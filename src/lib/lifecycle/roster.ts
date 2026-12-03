import { prisma } from "@/lib/prisma";
import { isRealExternalCandidate } from "@/lib/lifecycle/exclude";
import {
  classifyLifecycleStage,
  daysBetween,
  inferMigrationSource,
} from "@/lib/lifecycle/classify";
import type { LifecycleUserSnapshot } from "@/lib/lifecycle/types";

function maxDate(dates: Array<Date | null | undefined>): Date {
  let best = new Date(0);
  for (const d of dates) {
    if (d && d.getTime() > best.getTime()) best = d;
  }
  return best.getTime() === 0 ? new Date() : best;
}

/**
 * Load all real external workspace owners with activation metrics.
 */
export async function loadRealExternalRoster(
  now = new Date()
): Promise<LifecycleUserSnapshot[]> {
  const memberships = await prisma.membership.findMany({
    where: { role: "OWNER", workspace: { disabledAt: null } },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          name: true,
          plan: true,
          platformRole: true,
          createdAt: true,
          updatedAt: true,
          stripeCustomerId: true,
          stripeSubscriptionId: true,
          lifecycleUnsubscribedAt: true,
          lifecycleMutedUntil: true,
        },
      },
      workspace: {
        select: {
          id: true,
          name: true,
          isInternal: true,
          updatedAt: true,
          onboardingData: true,
        },
      },
    },
  });

  const candidates = memberships.filter((m) =>
    isRealExternalCandidate({
      email: m.user.email,
      platformRole: m.user.platformRole,
      isInternal: m.workspace.isInternal,
      workspaceName: m.workspace.name,
    })
  );

  // One row per user (prefer first non-internal owned workspace)
  const byUser = new Map<string, (typeof candidates)[number]>();
  for (const m of candidates) {
    if (!byUser.has(m.userId)) byUser.set(m.userId, m);
  }

  const out: LifecycleUserSnapshot[] = [];

  for (const m of byUser.values()) {
    const wsId = m.workspaceId;
    const userId = m.userId;

    const [
      senderVerified,
      contactAgg,
      subscribedCount,
      forms,
      formContacts,
      testSent,
      campaigns,
      emailSum,
      emailSum30,
      scribeDrafts,
      scribeAwaiting,
      session,
      contactSources,
    ] = await Promise.all([
      prisma.senderIdentity.count({
        where: { workspaceId: wsId, status: "VERIFIED" },
      }),
      prisma.contact.count({ where: { workspaceId: wsId } }),
      prisma.contact.count({
        where: { workspaceId: wsId, status: "SUBSCRIBED" },
      }),
      prisma.signupForm.findMany({
        where: { workspaceId: wsId },
        select: { status: true },
      }),
      prisma.contact.count({
        where: {
          workspaceId: wsId,
          OR: [
            { source: { startsWith: "form:" } },
            { source: { startsWith: "signup" } },
          ],
        },
      }),
      prisma.campaign.count({
        where: { workspaceId: wsId, testSentAt: { not: null } },
      }),
      prisma.campaign.findMany({
        where: {
          workspaceId: wsId,
          sentAt: { not: null },
          status: { in: ["COMPLETED", "SENDING", "PAUSED"] },
        },
        select: { sentAt: true, sentCount: true },
        orderBy: { sentAt: "desc" },
      }),
      prisma.campaign.aggregate({
        where: { workspaceId: wsId },
        _sum: { sentCount: true },
      }),
      prisma.campaign.aggregate({
        where: {
          workspaceId: wsId,
          sentAt: { gte: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000) },
        },
        _sum: { sentCount: true },
      }),
      prisma.marketingAutopilotDraft.count({ where: { workspaceId: wsId } }),
      prisma.marketingAutopilotDraft.count({
        where: { workspaceId: wsId, status: "AWAITING_APPROVAL" },
      }),
      prisma.session.findFirst({
        where: { userId },
        orderBy: { expires: "desc" },
        select: { expires: true },
      }),
      prisma.contact.findMany({
        where: {
          workspaceId: wsId,
          NOT: { source: null },
        },
        distinct: ["source"],
        select: { source: true },
        take: 20,
      }),
    ]);

    // Checkout abandoned: Stripe customer created without an active subscription,
    // or a checkout_started analytics event that references this user/workspace.
    let checkoutStarted =
      Boolean(m.user.stripeCustomerId) && !m.user.stripeSubscriptionId;
    let checkoutPlan: string | null = null;
    if (!checkoutStarted || !checkoutPlan) {
      const recent = await prisma.productAnalyticsEvent.findMany({
        where: {
          event: { in: ["checkout_started", "begin_checkout"] },
          createdAt: { gte: m.user.createdAt },
        },
        select: { props: true },
        take: 80,
      });
      for (const ev of recent) {
        const props = (ev.props || {}) as Record<string, unknown>;
        const blob = JSON.stringify(props);
        if (blob.includes(userId) || blob.includes(wsId)) {
          checkoutStarted = true;
          if (typeof props.plan === "string") checkoutPlan = props.plan;
          break;
        }
      }
    }

    const lastCampaignAt = campaigns[0]?.sentAt ?? null;
    const lastActivityAt = maxDate([
      m.user.updatedAt,
      m.workspace.updatedAt,
      lastCampaignAt,
      // Auth.js sessions expire in the future; approximate last login as expires - 30d when present
      session?.expires
        ? new Date(session.expires.getTime() - 30 * 24 * 60 * 60 * 1000)
        : null,
    ]);

    const base = {
      userId,
      email: m.user.email,
      name: m.user.name,
      workspaceId: wsId,
      workspaceName: m.workspace.name,
      plan: m.user.plan,
      signupAt: m.user.createdAt,
      lastActivityAt,
      daysSinceActivity: daysBetween(lastActivityAt, now),
      senderVerified: senderVerified > 0,
      contacts: contactAgg,
      subscribedContacts: subscribedCount,
      signupTools: forms.length,
      signupToolPublished: forms.some((f) => f.status === "ACTIVE"),
      signupToolContacts: formContacts,
      testSent: testSent > 0,
      campaignsSent: campaigns.length,
      lastCampaignAt,
      emailsSentTotal: emailSum._sum.sentCount ?? 0,
      emailsSent30d: emailSum30._sum.sentCount ?? 0,
      scribeDrafts,
      scribeAwaitingApproval: scribeAwaiting,
      migrationSource: inferMigrationSource(
        contactSources.map((c) => c.source || "")
      ),
      checkoutStarted,
      checkoutPlan,
      paid: Boolean(m.user.stripeSubscriptionId),
      lifecycleUnsubscribedAt: m.user.lifecycleUnsubscribedAt,
      lifecycleMutedUntil: m.user.lifecycleMutedUntil,
    };

    const { stage, recommendedAction } = classifyLifecycleStage({
      ...base,
      now,
    });

    out.push({ ...base, stage, recommendedAction });
  }

  out.sort((a, b) => a.signupAt.getTime() - b.signupAt.getTime());
  return out;
}

export function summarizeRoster(roster: LifecycleUserSnapshot[]) {
  const stageCounts = Object.fromEntries(
    [
      "SIGNED_UP_ONLY",
      "NEEDS_SENDER",
      "READY_FOR_CONTACTS",
      "HAS_CONTACTS_NO_SEND",
      "FIRST_SEND_COMPLETE",
      "ACTIVE_SENDER",
      "DORMANT_SENDER",
      "SIGNUP_TOOL_USER",
      "SCRIBE_USER",
      "CHECKOUT_ABANDONED",
    ].map((k) => [k, 0])
  ) as Record<string, number>;

  for (const u of roster) {
    stageCounts[u.stage] = (stageCounts[u.stage] || 0) + 1;
  }

  const neverSent = roster.filter((u) => u.campaignsSent === 0).length;
  const sentOnce = roster.filter((u) => u.campaignsSent === 1).length;
  const sent2plus = roster.filter((u) => u.campaignsSent >= 2).length;

  return {
    realUsers: roster.length,
    stageCounts,
    totalContacts: roster.reduce((n, u) => n + u.contacts, 0),
    totalCampaigns: roster.reduce((n, u) => n + u.campaignsSent, 0),
    totalEmailsSent: roster.reduce((n, u) => n + u.emailsSentTotal, 0),
    neverSent,
    sentOnce,
    sent2plus,
    inactive7d: roster.filter((u) => u.daysSinceActivity >= 7).length,
    inactive30d: roster.filter((u) => u.daysSinceActivity >= 30).length,
    active7d: roster.filter((u) => u.daysSinceActivity < 7).length,
    active30d: roster.filter((u) => u.daysSinceActivity < 30).length,
  };
}
