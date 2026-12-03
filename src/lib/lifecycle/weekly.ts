import { prisma } from "@/lib/prisma";
import { loadRealExternalRoster, summarizeRoster } from "@/lib/lifecycle/roster";

/**
 * Extra Friday owner-summary lines for real-user activation + lifecycle.
 */
export async function buildLifecycleWeeklySection(now = new Date()): Promise<string[]> {
  const since = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const roster = await loadRealExternalRoster(now);
  const summary = summarizeRoster(roster);

  const newUsers = roster.filter((u) => u.signupAt >= since).length;
  const senderVerified = roster.filter((u) => u.senderVerified).length;
  const contactsAdded = roster.filter((u) => u.contacts > 0).length;
  const signupPublished = roster.filter((u) => u.signupToolPublished).length;
  const firstCampaigns = roster.filter((u) => u.campaignsSent >= 1).length;
  const repeatSenders = roster.filter((u) => u.campaignsSent >= 2).length;
  const paidUsers = roster.filter((u) => u.paid).length;
  const freeUsers = roster.length - paidUsers;

  const newPaid = await prisma.user.count({
    where: {
      stripeSubscriptionId: { not: null },
      // approximate: updated into paid recently — best-effort
      updatedAt: { gte: since },
      plan: { not: "FREE" },
    },
  });

  const lifecycleSent = await prisma.lifecycleSendLog.count({
    where: { status: "sent", createdAt: { gte: since } },
  });
  const lifecycleClicks = await prisma.productAnalyticsEvent.count({
    where: { event: "lifecycle_email_clicked", createdAt: { gte: since } },
  });
  const lifecycleGoals = await prisma.productAnalyticsEvent.count({
    where: { event: "lifecycle_goal_completed", createdAt: { gte: since } },
  });
  // Reactivated = lifecycle send then user activity within 7d — approximate via updatedAt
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
      ? "FREE→PAID — zero paid subscribers among real external users"
      : "Monitor paid conversion after activation improves.";

  const systemNext =
    (sc.HAS_CONTACTS_NO_SEND || 0) > 0
      ? "Prioritize contacts_no_campaign lifecycle emails (owner-approved queue)."
      : "Run lifecycle tick under frequency caps; keep acquisition report separate.";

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
    "",
    `SENDER VERIFIED: ${senderVerified}`,
    `CONTACTS ADDED: ${contactsAdded}`,
    `SIGNUP TOOLS PUBLISHED: ${signupPublished}`,
    `FIRST CAMPAIGNS: ${firstCampaigns}`,
    `REPEAT SENDERS: ${repeatSenders}`,
    "",
    `TOTAL REAL CUSTOMER CONTACTS: ${summary.totalContacts}`,
    `NEW CONTACTS THIS WEEK: ${await prisma.contact.count({
      where: {
        createdAt: { gte: since },
        workspace: { isInternal: false },
      },
    })}`,
    "",
    `LIFECYCLE EMAILS SENT: ${lifecycleSent}`,
    `LIFECYCLE CLICKS: ${lifecycleClicks}`,
    `LIFECYCLE USERS REACTIVATED: ${reactivated}`,
    `LIFECYCLE GOALS COMPLETED: ${lifecycleGoals}`,
    "",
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
    `SYSTEM ACTION NEXT WEEK: ${systemNext}`,
    "OWNER ACTION: NONE unless truly needed",
  ];
}
