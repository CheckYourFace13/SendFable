import { prisma } from "@/lib/prisma";
import { loadRealExternalRoster, summarizeRoster } from "@/lib/lifecycle/roster";
import { FIRST_REACTIVATION_BATCH_EMAILS } from "@/lib/lifecycle/first-batch";
import { PLANS } from "@/lib/plans";
import type { Plan } from "@prisma/client";

function mrrFromPlan(plan: Plan): number {
  return PLANS[plan]?.monthlyPrice || 0;
}

/**
 * Extra Friday owner-summary lines for real-user activation + lifecycle.
 * Command-center format: users → usage → funnel signals → bottleneck → next action.
 */
export async function buildLifecycleWeeklySection(now = new Date()): Promise<string[]> {
  const since = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const roster = await loadRealExternalRoster(now);
  const summary = summarizeRoster(roster);

  const newUsers = roster.filter((u) => u.signupAt >= since).length;
  const senderVerified = roster.filter((u) => u.senderVerified).length;
  const contactsAdded = roster.filter((u) => u.contacts > 0).length;
  const signupPublished = roster.filter((u) => u.signupToolPublished).length;
  const signupToolContacts = roster.reduce((n, u) => n + (u.signupToolContacts || 0), 0);
  const firstCampaigns = roster.filter((u) => u.campaignsSent >= 1).length;
  const repeatSenders = roster.filter((u) => u.campaignsSent >= 2).length;
  const paidUsers = roster.filter((u) => u.paid).length;
  const freeUsers = roster.length - paidUsers;
  const mrr = roster.reduce((sum, u) => sum + (u.paid ? mrrFromPlan(u.plan as Plan) : 0), 0);
  const scribeUsers = roster.filter((u) => u.scribeDrafts > 0).length;
  const scribeDrafts = roster.reduce((n, u) => n + u.scribeDrafts, 0);
  const scribeAwaiting = roster.reduce((n, u) => n + u.scribeAwaitingApproval, 0);

  const newPaid = await prisma.user.count({
    where: {
      stripeSubscriptionId: { not: null },
      updatedAt: { gte: since },
      plan: { not: "FREE" },
    },
  });

  const control = await prisma.lifecycleControl
    .findUnique({ where: { id: "default" } })
    .catch(() => null);
  const reactivationApproved =
    control?.initialReactivationApproved === true ||
    process.env.LIFECYCLE_INITIAL_REACTIVATION_APPROVED === "true";
  const reactivationStatus = !control?.enabled
    ? "DISABLED"
    : reactivationApproved
      ? "ACTIVE"
      : "PAUSED";

  const lifecycleSent = await prisma.lifecycleSendLog.count({
    where: { status: "sent", createdAt: { gte: since } },
  });
  const lifecycleClicks = await prisma.productAnalyticsEvent.count({
    where: { event: "lifecycle_email_clicked", createdAt: { gte: since } },
  });
  const lifecycleReturns = await prisma.productAnalyticsEvent.count({
    where: { event: "lifecycle_email_returned", createdAt: { gte: since } },
  }).catch(async () =>
    prisma.productAnalyticsEvent.count({
      where: { event: "lifecycle_email_opened", createdAt: { gte: since } },
    }).catch(() => 0)
  );
  const lifecycleGoals = await prisma.productAnalyticsEvent.count({
    where: { event: "lifecycle_goal_completed", createdAt: { gte: since } },
  });
  const sentUserIds = (
    await prisma.lifecycleSendLog.findMany({
      where: { status: "sent", createdAt: { gte: since } },
      select: { userId: true },
      distinct: ["userId"],
    })
  ).map((r: { userId: string }) => r.userId);
  const reactivated = roster.filter(
    (u) => sentUserIds.includes(u.userId) && u.daysSinceActivity < 7
  ).length;

  const migrationPage = await prisma.productAnalyticsEvent.count({
    where: {
      event: { in: ["migration_page_viewed", "migrate_page_view"] },
      createdAt: { gte: since },
    },
  }).catch(() => 0);
  const migrationStarted = await prisma.productAnalyticsEvent.count({
    where: { event: "migration_started", createdAt: { gte: since } },
  });
  const csvImports = await prisma.productAnalyticsEvent.count({
    where: {
      event: { in: ["csv_import_completed", "contacts_added"] },
      createdAt: { gte: since },
    },
  });

  const sc = summary.stageCounts;
  const bottleneckActivation =
    (sc.HAS_CONTACTS_NO_SEND || 0) >= (sc.NEEDS_SENDER || 0) &&
    (sc.HAS_CONTACTS_NO_SEND || 0) > 0
      ? "HAS_CONTACTS_NO_SEND — users have lists but never launched a campaign"
      : (sc.NEEDS_SENDER || 0) > 0
        ? "NEEDS_SENDER — verification blocks sending"
        : (sc.SIGNED_UP_ONLY || 0) > 0
          ? "SIGNED_UP_ONLY — no meaningful setup yet"
          : (sc.DORMANT_SENDER || 0) > 0
            ? "DORMANT_SENDER — prior senders went quiet"
            : "Insufficient sample to name a new activation bottleneck.";

  const growthBottleneck =
    paidUsers === 0
      ? "FREE→PAID — zero paid subscribers among real external users (activate first; do not nag)"
      : "Monitor paid conversion after activation improves.";

  const systemNext =
    reactivationStatus === "PAUSED"
      ? `Reactivation READY for first-batch (${FIRST_REACTIVATION_BATCH_EMAILS.length}): CNU → bakers → Progenetix → Mutual Mad → Paripex. Awaiting owner approve (LIFECYCLE_INITIAL_REACTIVATION_APPROVED).`
      : (sc.HAS_CONTACTS_NO_SEND || 0) > 0
        ? "Send contacts_no_campaign lifecycle emails under frequency caps (first campaign / Scribe secondary)."
        : "Run lifecycle tick under frequency caps; keep acquisition report separate.";

  const ownerAction =
    reactivationStatus === "PAUSED"
      ? "Approve initial reactivation when ready (set LIFECYCLE_INITIAL_REACTIVATION_APPROVED=true or flip LifecycleControl). Do not change pricing or safety thresholds."
      : "NONE unless truly needed";

  return [
    "",
    "── USER ACTIVATION / LIFECYCLE ──",
    `TOTAL REAL USERS: ${summary.realUsers}`,
    `NEW USERS THIS WEEK: ${newUsers}`,
    `ACTIVE USERS 7D: ${summary.active7d}`,
    `ACTIVE USERS 30D: ${summary.active30d}`,
    "",
    `FREE USERS: ${freeUsers}`,
    `PAID USERS: ${paidUsers}`,
    `NEW PAID THIS WEEK: ${newPaid}`,
    `MRR: $${mrr}`,
    "",
    `SENDER VERIFIED: ${senderVerified}`,
    `CONTACTS ADDED (users with ≥1): ${contactsAdded}`,
    `TOTAL REAL CUSTOMER CONTACTS: ${summary.totalContacts}`,
    `NEW CONTACTS THIS WEEK: ${await prisma.contact.count({
      where: {
        createdAt: { gte: since },
        workspace: { isInternal: false },
      },
    })}`,
    "",
    `SIGNUP TOOLS PUBLISHED: ${signupPublished}`,
    `SIGNUP TOOL CONTACTS: ${signupToolContacts}`,
    `FIRST CAMPAIGNS: ${firstCampaigns}`,
    `REPEAT SENDERS: ${repeatSenders}`,
    "",
    `SCRIBE USERS: ${scribeUsers}`,
    `SCRIBE DRAFTS: ${scribeDrafts}`,
    `SCRIBE AWAITING APPROVAL: ${scribeAwaiting}`,
    "",
    `MIGRATION PAGE → STARTED → IMPORT SIGNALS: ${migrationPage} → ${migrationStarted} → ${csvImports}`,
    "",
    `REACTIVATION: ${reactivationStatus}`,
    `USERS TARGETED (first batch): ${FIRST_REACTIVATION_BATCH_EMAILS.length}`,
    `REMAINING REAL USERS HELD: ${Math.max(0, summary.realUsers - FIRST_REACTIVATION_BATCH_EMAILS.length)}`,
    "",
    ...(await (async () => {
      const batchEmails = FIRST_REACTIVATION_BATCH_EMAILS as readonly string[];
      const batchUsers = roster.filter((u) =>
        batchEmails.includes(u.email.trim().toLowerCase())
      );
      const batchIds = batchUsers.map((u) => u.userId);
      const cohortSent = await prisma.lifecycleSendLog.count({
        where: {
          status: "sent",
          createdAt: { gte: since },
          OR: [
            { meta: { path: ["initialCohort"], equals: true } },
            { userId: { in: batchIds } },
          ],
        },
      });
      // Lifecycle has no separate SES delivery row; treat successful sends as delivered unless failed.
      const cohortFailed = await prisma.lifecycleSendLog.count({
        where: {
          status: "failed",
          createdAt: { gte: since },
          OR: [
            { meta: { path: ["initialCohort"], equals: true } },
            { userId: { in: batchIds } },
          ],
        },
      });
      const cohortClicks = await prisma.productAnalyticsEvent.count({
        where: {
          event: "lifecycle_email_clicked",
          createdAt: { gte: since },
        },
      });
      const cohortReturns = await prisma.productAnalyticsEvent
        .count({
          where: { event: "lifecycle_email_returned", createdAt: { gte: since } },
        })
        .catch(() => lifecycleReturns);
      const cohortGoals = await prisma.productAnalyticsEvent.count({
        where: {
          event: "lifecycle_goal_completed",
          createdAt: { gte: since },
        },
      });
      const firstCampaignsWeek = await prisma.productAnalyticsEvent.count({
        where: {
          event: { in: ["first_campaign_sent", "lifecycle_goal_completed"] },
          createdAt: { gte: since },
        },
      });
      // Prefer cohort business outcomes from roster deltas this week when available.
      const batchFirstCampaigns = batchUsers.filter((u) => u.campaignsSent === 1).length;
      const batchRepeat = batchUsers.filter((u) => u.campaignsSent >= 2).length;
      const checkouts = await prisma.productAnalyticsEvent.count({
        where: {
          event: { in: ["begin_checkout", "checkout_started"] },
          createdAt: { gte: since },
        },
      });
      const paidEvents = await prisma.productAnalyticsEvent.count({
        where: {
          event: { in: ["checkout_completed", "purchase", "subscription_started"] },
          createdAt: { gte: since },
        },
      });
      return [
        "── FIRST-BATCH REACTIVATION (this week) ──",
        `REACTIVATION SENT: ${cohortSent}`,
        `REACTIVATION DELIVERED: ${Math.max(0, cohortSent - cohortFailed)}`,
        `CLICKS: ${cohortClicks}`,
        `RETURNS: ${cohortReturns}`,
        `GOALS COMPLETED: ${cohortGoals}`,
        `FIRST CAMPAIGNS: ${batchFirstCampaigns} (batch stock) / events ${firstCampaignsWeek}`,
        `REPEAT CAMPAIGNS: ${batchRepeat}`,
        `CHECKOUTS: ${checkouts}`,
        `PAID: ${paidEvents}`,
        "",
        `LIFECYCLE EMAILS SENT (all): ${lifecycleSent}`,
        `LIFECYCLE USERS REACTIVATED: ${reactivated}`,
        "",
      ];
    })()),
    "Lifecycle stage counts:",
    `SIGNED_UP_ONLY: ${sc.SIGNED_UP_ONLY || 0}`,
    `NEEDS_SENDER: ${sc.NEEDS_SENDER || 0}`,
    `READY_FOR_CONTACTS: ${sc.READY_FOR_CONTACTS || 0}`,
    `HAS_CONTACTS_NO_SEND: ${sc.HAS_CONTACTS_NO_SEND || 0}`,
    `FIRST_SEND_COMPLETE: ${sc.FIRST_SEND_COMPLETE || 0}`,
    `ACTIVE_SENDER: ${sc.ACTIVE_SENDER || 0}`,
    `DORMANT_SENDER: ${sc.DORMANT_SENDER || 0}`,
    `CHECKOUT_ABANDONED: ${sc.CHECKOUT_ABANDONED || 0}`,
    "",
    `BIGGEST USER ACTIVATION BOTTLENECK: ${bottleneckActivation}`,
    `BIGGEST GROWTH BOTTLENECK: ${growthBottleneck}`,
    `NEXT AUTOMATIC ACTION: ${systemNext}`,
    `OWNER ACTION: ${ownerAction}`,
  ];
}
