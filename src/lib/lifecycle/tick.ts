import { prisma } from "@/lib/prisma";
import {
  ensureLifecycleControl,
  envInitialReactivationApproved,
  lifecycleGeneralEnabled,
  lifecycleTestMode,
} from "@/lib/lifecycle/control";
import { decideLifecycleEmail, loadSendHistory, sortReactivationQueue } from "@/lib/lifecycle/engine";
import { loadRealExternalRoster } from "@/lib/lifecycle/roster";
import { sendLifecycleEmailToUser } from "@/lib/lifecycle/send";
import { isFirstReactivationBatchEmail } from "@/lib/lifecycle/first-batch";
import {
  LIFECYCLE_INITIAL_DAILY_CAP,
  type LifecycleDecision,
} from "@/lib/lifecycle/types";

export type LifecycleTickResult = {
  ran: boolean;
  actions: string[];
  preview: LifecycleDecision[];
};

/**
 * Worker tick for owner lifecycle.
 * Initial reactivation stays paused until owner approval.
 * Ongoing automation only runs after approval (or for brand-new signups later).
 */
export async function runLifecycleTick(now = new Date()): Promise<LifecycleTickResult> {
  const actions: string[] = [];
  if (!lifecycleGeneralEnabled()) {
    return { ran: false, actions: ["disabled"], preview: [] };
  }

  const control = await ensureLifecycleControl();
  const roster = await loadRealExternalRoster(now);
  actions.push(`roster:${roster.length}`);

  const decisions: LifecycleDecision[] = [];
  for (const snap of roster) {
    // Initial cohort only includes the owner-curated first batch (excludes Etsy/Heattok).
    if (!isFirstReactivationBatchEmail(snap.email)) continue;
    const history = await loadSendHistory(snap.userId, now);
    const d = decideLifecycleEmail(snap, { now, ...history, isInitialCohort: true });
    if (!d.skip) decisions.push(d);
  }
  const queue = sortReactivationQueue(decisions);
  actions.push(`eligible:${queue.length}`);

  const approved =
    control.initialReactivationApproved || envInitialReactivationApproved();
  const paused = control.initialReactivationPaused && !approved;

  if (paused) {
    await prisma.lifecycleControl.update({
      where: { id: "default" },
      data: { lastTickAt: now },
    });
    return {
      ran: true,
      actions: [...actions, "initial_paused_awaiting_owner"],
      preview: queue.slice(0, 20),
    };
  }

  // After approval: send up to daily cap (test mode still allowlist-gated in send)
  let sent = 0;
  const dayStart = new Date(now);
  dayStart.setUTCHours(0, 0, 0, 0);
  const sentToday = await prisma.lifecycleSendLog.count({
    where: {
      status: "sent",
      createdAt: { gte: dayStart },
      meta: { path: ["initialCohort"], equals: true },
    },
  });
  const remaining = Math.max(0, LIFECYCLE_INITIAL_DAILY_CAP - sentToday);
  actions.push(`daily_remaining:${remaining}`);

  for (const d of queue) {
    if (sent >= remaining) break;
    if (lifecycleTestMode()) {
      // send helper enforces allowlist
    }
    const snap = roster.find((r) => r.userId === d.userId);
    if (!snap) continue;
    const result = await sendLifecycleEmailToUser(snap, {
      initialCohort: true,
      now,
    });
    actions.push(`user:${d.userId.slice(0, 8)}:${result.status}:${result.reason || "ok"}`);
    if (result.status === "sent") sent += 1;
  }

  await prisma.lifecycleControl.update({
    where: { id: "default" },
    data: {
      lastTickAt: now,
      ...(approved && !control.initialReactivationApproved
        ? { initialReactivationApproved: true, initialReactivationPaused: false }
        : {}),
    },
  });

  return { ran: true, actions, preview: queue.slice(0, 20) };
}

/** Owner-readable preview of the initial reactivation queue (no sends). */
export async function buildInitialReactivationPreview(now = new Date()) {
  const roster = await loadRealExternalRoster(now);
  const rows: Array<{
    email: string;
    business: string;
    stage: string;
    lastActive: string;
    contacts: number;
    campaignsSent: number;
    emailWeWouldSend: string;
    why: string;
    cta: string;
    skipReason?: string;
  }> = [];

  for (const snap of roster) {
    const history = await loadSendHistory(snap.userId, now);
    const d = decideLifecycleEmail(snap, { now, ...history, isInitialCohort: true });
    rows.push({
      email: snap.email,
      business: snap.workspaceName,
      stage: snap.stage,
      lastActive: snap.lastActivityAt.toISOString().slice(0, 10),
      contacts: snap.contacts,
      campaignsSent: snap.campaignsSent,
      emailWeWouldSend: d.skip ? "(skip)" : d.subject,
      why: d.skip ? d.skipReason || d.reason : d.reason,
      cta: d.skip ? "—" : d.primaryCtaLabel,
      skipReason: d.skipReason,
    });
  }

  const eligible = rows.filter((r) => !r.skipReason);
  const skipped = rows.filter((r) => r.skipReason);
  const ordered = sortReactivationQueue(
    (
      await Promise.all(
        roster.map(async (snap) => {
          const history = await loadSendHistory(snap.userId, now);
          return decideLifecycleEmail(snap, { now, ...history, isInitialCohort: true });
        })
      )
    ).filter((d) => !d.skip)
  );

  return {
    roster,
    rows,
    eligibleCount: eligible.length,
    skippedCount: skipped.length,
    firstFive: ordered.slice(0, 5).map((d) => ({
      email: d.email,
      business: d.workspaceName,
      stage: d.stage,
      subject: d.subject,
      cta: d.primaryCtaLabel,
      reason: d.reason,
    })),
  };
}
