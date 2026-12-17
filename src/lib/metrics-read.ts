import { prisma } from "@/lib/prisma";
import {
  HUMAN_VISIT_EVENTS,
  PAID_CONVERSION_EVENTS,
  buildMetricsSummary,
} from "@/lib/metrics-summary";

const MAX_DAYS = 90;

/** Aggregate counts only. Callers must already have checked the read secret. */
export async function loadOwnerMetrics(requestedDays: number) {
  const days = Number.isFinite(requestedDays)
    ? Math.min(MAX_DAYS, Math.max(1, Math.floor(requestedDays)))
    : 28;
  const until = new Date();
  const since = new Date(until.getTime() - (days - 1) * 24 * 60 * 60 * 1000);
  since.setUTCHours(0, 0, 0, 0);

  const customer = { platformRole: "NONE" as const };

  const [visitRows, signupRows, sendRows, paidRows, currentPaidAccounts] = await Promise.all([
    prisma.productAnalyticsEvent.findMany({
      where: {
        createdAt: { gte: since },
        event: { in: [...HUMAN_VISIT_EVENTS] },
      },
      select: { createdAt: true, utmSource: true, props: true },
    }),
    prisma.user.findMany({
      where: { createdAt: { gte: since }, ...customer },
      select: { createdAt: true },
    }),
    prisma.campaign.findMany({
      where: { sentAt: { not: null }, workspace: { isInternal: false } },
      select: { workspaceId: true, sentAt: true },
    }),
    prisma.productAnalyticsEvent.findMany({
      where: {
        createdAt: { gte: since },
        event: { in: [...PAID_CONVERSION_EVENTS] },
      },
      select: { createdAt: true, sessionId: true, props: true },
    }),
    prisma.user.count({
      where: {
        ...customer,
        plan: { not: "FREE" },
        stripeSubscriptionId: { not: null },
      },
    }),
  ]);

  const summary = buildMetricsSummary({
    since,
    until,
    visits: visitRows.map((row) => ({
      createdAt: row.createdAt,
      utmSource: row.utmSource,
      props: (row.props || {}) as Record<string, unknown>,
    })),
    signups: signupRows,
    firstSends: sendRows.flatMap((row) =>
      row.sentAt ? [{ workspaceId: row.workspaceId, sentAt: row.sentAt }] : []
    ),
    paidEvents: paidRows.map((row) => ({
      createdAt: row.createdAt,
      sessionId: row.sessionId,
      props: (row.props || {}) as Record<string, unknown>,
    })),
    currentPaidAccounts,
  });

  return { days, since, until, summary };
}
