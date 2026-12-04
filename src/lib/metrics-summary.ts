import { timingSafeEqual } from "node:crypto";

/** Page-view events already recorded by the marketing beacon. */
export const HUMAN_VISIT_EVENTS = [
  "homepage_view",
  "pricing_view",
  "comparison_view",
  "guide_view",
  "industry_page_view",
  "template_page_view",
  "sms_view",
  "autopilot_page_view",
  "competitor_page_view",
  "mailchimp_page_view",
  "pricing_comparison_view",
] as const;

export const PAID_CONVERSION_EVENTS = ["checkout_completed", "subscription_started"] as const;

const MIN_SECRET_LENGTH = 24;

export function metricsSecretConfigured(secret: string | undefined | null): boolean {
  return Boolean(secret && secret.length >= MIN_SECRET_LENGTH);
}

/** Bearer token only. Query strings are rejected so the secret is not logged in URLs. */
export function metricsAuthorized(
  authorizationHeader: string | null | undefined,
  secret: string | undefined | null
): boolean {
  if (!metricsSecretConfigured(secret)) return false;
  const header = authorizationHeader?.trim() ?? "";
  if (!header.toLowerCase().startsWith("bearer ")) return false;
  const presented = header.slice(7).trim();
  const expected = secret as string;
  const a = Buffer.from(presented);
  const b = Buffer.from(expected);
  if (a.length !== b.length || a.length === 0) return false;
  return timingSafeEqual(a, b);
}

export function utcDay(input: Date): string {
  return input.toISOString().slice(0, 10);
}

export function visitSource(utmSource?: string | null, referrerDomain?: string | null): string {
  const utm = (utmSource || "").trim().toLowerCase();
  if (utm && utm !== "sf_qa") return utm.slice(0, 80);
  const ref = (referrerDomain || "").trim().toLowerCase();
  if (ref) return ref.slice(0, 80);
  return "direct";
}

export function isHumanAnalyticsProps(props: Record<string, unknown> | null | undefined): boolean {
  if (!props) return true;
  return props.qa !== true && props.automated !== true && props.internal !== true;
}

export type VisitRow = {
  createdAt: Date;
  utmSource?: string | null;
  props?: Record<string, unknown> | null;
};

export type SignupRow = { createdAt: Date };

export type ActivationRow = { workspaceId: string; sentAt: Date };

export type PaidEventRow = {
  createdAt: Date;
  sessionId?: string | null;
  props?: Record<string, unknown> | null;
};

export type MetricsDay = {
  date: string;
  visitsBySource: Record<string, number>;
  signups: number;
  activatedWorkspaces: number;
  paidConversions: number;
};

function emptyDay(date: string): MetricsDay {
  return {
    date,
    visitsBySource: {},
    signups: 0,
    activatedWorkspaces: 0,
    paidConversions: 0,
  };
}

function daysInWindow(since: Date, until: Date): string[] {
  const out: string[] = [];
  const cursor = new Date(Date.UTC(since.getUTCFullYear(), since.getUTCMonth(), since.getUTCDate()));
  const end = new Date(Date.UTC(until.getUTCFullYear(), until.getUTCMonth(), until.getUTCDate()));
  while (cursor.getTime() <= end.getTime()) {
    out.push(utcDay(cursor));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return out;
}

/**
 * Counts only. Callers must pass rows that already exclude emails, names, and ids
 * other than the workspace id used to dedupe a first send.
 */
export function buildMetricsSummary(input: {
  since: Date;
  until: Date;
  visits: VisitRow[];
  signups: SignupRow[];
  firstSends: ActivationRow[];
  paidEvents: PaidEventRow[];
  currentPaidAccounts: number;
}): { daily: MetricsDay[]; totals: Omit<MetricsDay, "date" | "visitsBySource"> & { visits: number; currentPaidAccounts: number } } {
  const byDay = new Map<string, MetricsDay>();
  for (const date of daysInWindow(input.since, input.until)) {
    byDay.set(date, emptyDay(date));
  }

  let visits = 0;
  for (const row of input.visits) {
    if (!isHumanAnalyticsProps(row.props)) continue;
    const date = utcDay(row.createdAt);
    const day = byDay.get(date);
    if (!day) continue;
    const source = visitSource(row.utmSource, typeof row.props?.referrerDomain === "string" ? row.props.referrerDomain : null);
    day.visitsBySource[source] = (day.visitsBySource[source] || 0) + 1;
    visits += 1;
  }

  let signups = 0;
  for (const row of input.signups) {
    const day = byDay.get(utcDay(row.createdAt));
    if (!day) continue;
    day.signups += 1;
    signups += 1;
  }

  let activatedWorkspaces = 0;
  const seenWorkspace = new Set<string>();
  const firstSends = [...input.firstSends].sort((a, b) => a.sentAt.getTime() - b.sentAt.getTime());
  for (const row of firstSends) {
    if (seenWorkspace.has(row.workspaceId)) continue;
    seenWorkspace.add(row.workspaceId);
    const day = byDay.get(utcDay(row.sentAt));
    if (!day) continue;
    day.activatedWorkspaces += 1;
    activatedWorkspaces += 1;
  }

  let paidConversions = 0;
  const paidKeys = new Set<string>();
  for (const row of input.paidEvents) {
    if (!isHumanAnalyticsProps(row.props)) continue;
    const date = utcDay(row.createdAt);
    const day = byDay.get(date);
    if (!day) continue;
    const key = row.sessionId ? `${date}:${row.sessionId}` : `${date}:event:${paidKeys.size}`;
    if (paidKeys.has(key)) continue;
    paidKeys.add(key);
    day.paidConversions += 1;
    paidConversions += 1;
  }

  return {
    daily: [...byDay.values()],
    totals: {
      visits,
      signups,
      activatedWorkspaces,
      paidConversions,
      currentPaidAccounts: input.currentPaidAccounts,
    },
  };
}
