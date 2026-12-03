import { prisma } from "@/lib/prisma";
import {
  ACQUISITION_MAX_STAGE,
  ACQUISITION_MIN_BUSINESS_DAYS_PER_STAGE,
  acquisitionAutoRamp,
  acquisitionRampStageFromEnv,
  capsForStage,
} from "@/lib/acquisition/flags";
import { alertOwnerException } from "@/lib/acquisition/notify";

export type SafetyRates = {
  sent: number;
  bounced: number;
  complained: number;
  unsubscribed: number;
  bounceRate: number;
  complaintRate: number;
  unsubRate: number;
  sampleOk: boolean;
};

const HARD_COMPLAINT = 0.001;
const HARD_BOUNCE = 0.05;
const HARD_UNSUB = 0.05;
const SOFT_BOUNCE = 0.02;
const SOFT_UNSUB = 0.02;
const RAMP_COMPLAINT_MAX = 0.0005;
const RAMP_BOUNCE_MAX = 0.02;
const RAMP_UNSUB_MAX = 0.02;
/** Enough volume to judge delivery health before ramping (was 30 — blocked Stage 1 forever when inventory starved). */
const MIN_SAMPLE_FOR_RAMP = 10;
const MIN_SAMPLE_FOR_HARD = 20;
/**
 * Single bounce at small volume is noise (1/20 = 5%).
 * Require ≥2 bounce events, or a larger sample, before hard-pausing on bounce.
 */
const MIN_ABS_FOR_HARD_BOUNCE = 2;
const MIN_SAMPLE_FOR_SINGLE_EVENT_HARD_BOUNCE = 50;
/**
 * Unsub hard-pause at Stage 1 volume: rate alone is too twitchy.
 * Below 100 sends, require ≥3 absolute unsubs in addition to ≥5% rate.
 * At/above 100 sends, ≥5% rate is enough.
 */
const MIN_ABS_FOR_HARD_UNSUB_SMALL_SAMPLE = 3;
const MIN_SAMPLE_FOR_UNSUB_RATE_ONLY = 100;

/** Owner-facing thresholds (keep in sync with shouldHardPause / shouldReduceStage). */
export const UNSUB_SAFETY_THRESHOLDS = {
  softRate: SOFT_UNSUB,
  hardRate: HARD_UNSUB,
  minSentForHardEval: MIN_SAMPLE_FOR_HARD,
  smallSampleAbsFloor: MIN_ABS_FOR_HARD_UNSUB_SMALL_SAMPLE,
  rateOnlyMinSent: MIN_SAMPLE_FOR_UNSUB_RATE_ONLY,
} as const;

async function ensureControl() {
  return prisma.acquisitionPipelineControl.upsert({
    where: { id: "default" },
    create: { id: "default", rampStage: 1, stageEnteredAt: new Date() },
    update: {},
  });
}

/** Clicks / try visits / matched signups in the window — gate for Stage 4. */
export async function engagementEvidenceOverDays(days: number): Promise<{
  ok: boolean;
  reason: string;
  clicks: number;
  tryVisits: number;
  signups: number;
}> {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const [clicks, tryVisits, signups] = await Promise.all([
    prisma.acquisitionMessage.count({
      where: { dryRun: false, clickedAt: { gte: since } },
    }),
    prisma.acquisitionEvent.count({
      where: { type: "try_page_view", createdAt: { gte: since } },
    }),
    prisma.acquisitionEvent.count({
      where: {
        type: { in: ["signup_matched", "signup_completed"] },
        createdAt: { gte: since },
      },
    }),
  ]);
  if (clicks >= 2 || tryVisits >= 1 || signups >= 1) {
    return { ok: true, reason: "engagement_ok", clicks, tryVisits, signups };
  }
  return {
    ok: false,
    reason: "need_click_or_signup_evidence",
    clicks,
    tryVisits,
    signups,
  };
}

export async function ratesOverDays(days: number): Promise<SafetyRates> {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const msgs = await prisma.acquisitionMessage.findMany({
    where: {
      dryRun: false,
      sentAt: { gte: since },
      status: { in: ["SENT", "DELIVERED", "BOUNCED", "COMPLAINED"] },
    },
    select: { status: true },
  });
  const sent = msgs.length;
  if (sent === 0) {
    return {
      sent: 0,
      bounced: 0,
      complained: 0,
      unsubscribed: 0,
      bounceRate: 0,
      complaintRate: 0,
      unsubRate: 0,
      sampleOk: false,
    };
  }
  const bounced = msgs.filter((m) => m.status === "BOUNCED").length;
  const complained = msgs.filter((m) => m.status === "COMPLAINED").length;
  const unsubs = await prisma.acquisitionProspect.count({
    where: { status: "UNSUBSCRIBED", updatedAt: { gte: since } },
  });
  return {
    sent,
    bounced,
    complained,
    unsubscribed: unsubs,
    bounceRate: bounced / sent,
    complaintRate: complained / sent,
    unsubRate: unsubs / sent,
    sampleOk: sent >= MIN_SAMPLE_FOR_HARD,
  };
}

export async function getEffectiveRampStage(): Promise<number> {
  const control = await ensureControl();
  if (typeof control.rampStage === "number" && control.rampStage >= 1) {
    return Math.min(ACQUISITION_MAX_STAGE, control.rampStage);
  }
  return acquisitionRampStageFromEnv();
}

export async function getStageCaps(): Promise<{
  stage: number;
  newPerDay: number;
  totalPerDay: number;
}> {
  const stage = await getEffectiveRampStage();
  return { stage, ...capsForStage(stage) };
}

function businessDaysBetween(a: Date, b: Date): number {
  let days = 0;
  const cur = new Date(a.getTime());
  cur.setUTCHours(0, 0, 0, 0);
  const end = new Date(b.getTime());
  end.setUTCHours(0, 0, 0, 0);
  while (cur < end) {
    const wd = cur.getUTCDay();
    if (wd !== 0 && wd !== 6) days++;
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return days;
}

export async function hardPauseAcquisition(reason: string): Promise<void> {
  const control = await ensureControl();
  if (control.hardPause && control.pauseReason === reason && control.paused) {
    return;
  }
  await prisma.acquisitionPipelineControl.update({
    where: { id: "default" },
    data: {
      paused: true,
      pauseReason: reason,
      hardPause: true,
      // Never keep recovery active across a fresh hard pause (esp. complaints).
      recoveryMode: false,
      recoveryEnteredAt: null,
    },
  });
  await prisma.acquisitionEvent.create({
    data: { type: "hard_pause", meta: { reason } },
  });
  await alertOwnerException(
    `SendFable acquisition HARD PAUSE: ${reason}`,
    `Acquisition sending was hard-paused.\n\nReason: ${reason}\n\nRecoverable bounce-rate pauses may enter automatic RECOVERY (2 new INITIAL/day) or auto-resume when 7-day rates recover. Complaint pauses require review in /admin/acquisition.`
  );
}

async function autoResumeRecoverablePause(
  reason: string,
  rates: SafetyRates
): Promise<void> {
  await prisma.acquisitionPipelineControl.update({
    where: { id: "default" },
    data: {
      paused: false,
      pauseReason: null,
      hardPause: false,
      recoveryMode: false,
      recoveryEnteredAt: null,
    },
  });
  await prisma.acquisitionEvent.create({
    data: {
      type: "pipeline_auto_resumed",
      meta: {
        priorReason: reason,
        sent: rates.sent,
        bounced: rates.bounced,
        unsubscribed: rates.unsubscribed,
        bounceRate: rates.bounceRate,
        unsubRate: rates.unsubRate,
      },
    },
  });
}

function isRecoverablePauseReason(reason: string | null | undefined): boolean {
  if (!reason) return false;
  return (
    reason.startsWith("bounce_rate_") ||
    reason.startsWith("unsub_rate_") ||
    reason === "recovery_hard_bounce"
  );
}

/**
 * Bounce-rate hard pauses only may enter RECOVERY.
 * `recovery_hard_bounce` stays HARD_PAUSED (no immediate re-entry) until rates clear.
 * Unsub/complaint never use RECOVERY cadence.
 */
export function isRecoverableBouncePauseReason(
  reason: string | null | undefined
): boolean {
  if (!reason) return false;
  return reason.startsWith("bounce_rate_");
}

/** True when bounce/unsub hard pause is no longer justified by absolute counts + rates. */
export function shouldAutoResumeRecoverablePause(opts: {
  pauseReason: string | null | undefined;
  rates: SafetyRates;
}): boolean {
  if (!isRecoverablePauseReason(opts.pauseReason)) return false;
  if (opts.rates.complaintRate >= HARD_COMPLAINT || opts.rates.complained > 0) {
    return false;
  }
  // Still meets hard-pause criteria → stay paused
  if (
    shouldHardPause({
      sent: opts.rates.sent,
      bounceRate: opts.rates.bounceRate,
      complaintRate: opts.rates.complaintRate,
      unsubRate: opts.rates.unsubRate,
      bounced: opts.rates.bounced,
      unsubscribed: opts.rates.unsubscribed,
    }).pause
  ) {
    return false;
  }
  return true;
}

export async function reduceStage(reason: string): Promise<number> {
  const stage = await getEffectiveRampStage();
  const next = Math.max(1, stage - 1);
  if (next === stage) return stage;
  await ensureControl();
  await prisma.acquisitionPipelineControl.update({
    where: { id: "default" },
    data: { rampStage: next, stageEnteredAt: new Date() },
  });
  await prisma.acquisitionEvent.create({
    data: { type: "stage_reduced", meta: { from: stage, to: next, reason } },
  });
  return next;
}

export async function evaluateSafetyPauseAndBackoff(): Promise<{
  ok: boolean;
  hardPaused: boolean;
  recoveryAllowed: boolean;
  mode: "HARD_PAUSED" | "RECOVERY" | "HEALTHY";
  stage: number;
  rates: SafetyRates;
  autoResumed?: boolean;
}> {
  const rates7 = await ratesOverDays(7);
  const stage = await getEffectiveRampStage();
  const control = await ensureControl();
  const { canEnterRecoveryMode, enterRecoveryMode, deriveAcquisitionState } =
    await import("@/lib/acquisition/recovery");

  // Recoverable hard pauses must not stick forever after the window/counts improve.
  if (
    control.hardPause &&
    control.paused &&
    shouldAutoResumeRecoverablePause({
      pauseReason: control.pauseReason,
      rates: rates7,
    })
  ) {
    await autoResumeRecoverablePause(control.pauseReason || "unknown", rates7);
    return {
      ok: true,
      hardPaused: false,
      recoveryAllowed: false,
      mode: "HEALTHY",
      stage,
      rates: rates7,
      autoResumed: true,
    };
  }

  if (control.hardPause && control.paused) {
    // Bounce-rate deadlock break: enter restricted RECOVERY automatically.
    if (
      canEnterRecoveryMode({
        paused: control.paused,
        hardPause: control.hardPause,
        pauseReason: control.pauseReason,
        rates: rates7,
      })
    ) {
      await enterRecoveryMode(control.pauseReason || "bounce_rate_recovery");
      const snap = deriveAcquisitionState({
        paused: true,
        hardPause: true,
        recoveryMode: true,
        pauseReason: control.pauseReason,
      });
      return {
        ok: false,
        hardPaused: true,
        recoveryAllowed: true,
        mode: snap.state,
        stage,
        rates: rates7,
      };
    }
    // Clear stale recoveryMode if pause is no longer bounce-recoverable (e.g. complaint).
    if (control.recoveryMode) {
      await prisma.acquisitionPipelineControl.update({
        where: { id: "default" },
        data: { recoveryMode: false, recoveryEnteredAt: null },
      });
    }
    return {
      ok: false,
      hardPaused: true,
      recoveryAllowed: false,
      mode: "HARD_PAUSED",
      stage,
      rates: rates7,
    };
  }

  if (rates7.sent >= MIN_SAMPLE_FOR_HARD) {
    const decision = shouldHardPause({
      sent: rates7.sent,
      bounceRate: rates7.bounceRate,
      complaintRate: rates7.complaintRate,
      unsubRate: rates7.unsubRate,
      bounced: rates7.bounced,
      unsubscribed: rates7.unsubscribed,
    });
    if (decision.pause) {
      const reason =
        decision.reason === "complaint"
          ? `complaint_rate_${(rates7.complaintRate * 100).toFixed(3)}%`
          : decision.reason === "bounce"
            ? `bounce_rate_${(rates7.bounceRate * 100).toFixed(2)}%`
            : `unsub_rate_${(rates7.unsubRate * 100).toFixed(2)}%`;
      await hardPauseAcquisition(reason);
      // Immediately open bounce-rate recovery when eligible (no owner action).
      if (
        decision.reason === "bounce" &&
        canEnterRecoveryMode({
          paused: true,
          hardPause: true,
          pauseReason: reason,
          rates: rates7,
        })
      ) {
        await enterRecoveryMode(reason);
        return {
          ok: false,
          hardPaused: true,
          recoveryAllowed: true,
          mode: "RECOVERY",
          stage,
          rates: rates7,
        };
      }
      return {
        ok: false,
        hardPaused: true,
        recoveryAllowed: false,
        mode: "HARD_PAUSED",
        stage,
        rates: rates7,
      };
    }
    if (rates7.bounceRate > SOFT_BOUNCE || rates7.unsubRate > SOFT_UNSUB) {
      await reduceStage(
        rates7.bounceRate > SOFT_BOUNCE
          ? `soft_bounce_${(rates7.bounceRate * 100).toFixed(2)}%`
          : `soft_unsub_${(rates7.unsubRate * 100).toFixed(2)}%`
      );
    }
  }

  // Ensure recovery flag is clear when healthy.
  if (control.recoveryMode) {
    await prisma.acquisitionPipelineControl.update({
      where: { id: "default" },
      data: { recoveryMode: false, recoveryEnteredAt: null },
    });
  }

  return {
    ok: true,
    hardPaused: false,
    recoveryAllowed: false,
    mode: "HEALTHY",
    stage: await getEffectiveRampStage(),
    rates: rates7,
  };
}

export type RampEval = {
  stage: number;
  eligible: boolean;
  reason: string;
  nextStage: number | null;
  businessDaysInStage: number;
  rates: SafetyRates;
};

export async function evaluateAutoRamp(now = new Date()): Promise<RampEval> {
  const control = await ensureControl();
  const stage = await getEffectiveRampStage();
  const rates = await ratesOverDays(7);
  const entered = control.stageEnteredAt || control.updatedAt;
  const bizDays = businessDaysBetween(entered, now);

  if (!acquisitionAutoRamp()) {
    return {
      stage,
      eligible: false,
      reason: "auto_ramp_disabled",
      nextStage: null,
      businessDaysInStage: bizDays,
      rates,
    };
  }
  if (stage >= ACQUISITION_MAX_STAGE) {
    return {
      stage,
      eligible: false,
      reason: "max_stage",
      nextStage: null,
      businessDaysInStage: bizDays,
      rates,
    };
  }
  if (bizDays < ACQUISITION_MIN_BUSINESS_DAYS_PER_STAGE) {
    return {
      stage,
      eligible: false,
      reason: `need_${ACQUISITION_MIN_BUSINESS_DAYS_PER_STAGE}_business_days`,
      nextStage: stage + 1,
      businessDaysInStage: bizDays,
      rates,
    };
  }
  if (rates.sent < MIN_SAMPLE_FOR_RAMP) {
    return {
      stage,
      eligible: false,
      reason: `sample_too_small_${rates.sent}`,
      nextStage: stage + 1,
      businessDaysInStage: bizDays,
      rates,
    };
  }
  if (
    rates.complaintRate >= RAMP_COMPLAINT_MAX ||
    rates.bounceRate >= RAMP_BOUNCE_MAX ||
    rates.unsubRate >= RAMP_UNSUB_MAX
  ) {
    return {
      stage,
      eligible: false,
      reason: "health_gate",
      nextStage: stage + 1,
      businessDaysInStage: bizDays,
      rates,
    };
  }

  // Stage 4 (20/day) requires real engagement evidence, not delivery health alone.
  const next = stage + 1;
  if (next >= ACQUISITION_MAX_STAGE) {
    const engagement = await engagementEvidenceOverDays(7);
    if (!engagement.ok) {
      return {
        stage,
        eligible: false,
        reason: engagement.reason,
        nextStage: next,
        businessDaysInStage: bizDays,
        rates,
      };
    }
  }
  await prisma.acquisitionPipelineControl.update({
    where: { id: "default" },
    data: { rampStage: next, stageEnteredAt: now, lastRampEvalAt: now },
  });
  await prisma.acquisitionEvent.create({
    data: { type: "stage_ramped", meta: { from: stage, to: next } },
  });
  return {
    stage: next,
    eligible: true,
    reason: "ramped",
    nextStage: next < ACQUISITION_MAX_STAGE ? next + 1 : null,
    businessDaysInStage: 0,
    rates,
  };
}

export async function setRampStage(stage: number, reason: string): Promise<void> {
  const s = Math.min(ACQUISITION_MAX_STAGE, Math.max(1, stage));
  await ensureControl();
  await prisma.acquisitionPipelineControl.update({
    where: { id: "default" },
    data: { rampStage: s, stageEnteredAt: new Date() },
  });
  await prisma.acquisitionEvent.create({
    data: { type: "stage_set", meta: { stage: s, reason } },
  });
}

export function canRampGiven(opts: {
  autoRamp: boolean;
  stage: number;
  businessDaysInStage: number;
  sent: number;
  bounceRate: number;
  complaintRate: number;
  unsubRate: number;
  /** Required when promoting into Stage 4. */
  engagementOk?: boolean;
}): { eligible: boolean; reason: string } {
  if (!opts.autoRamp) return { eligible: false, reason: "auto_ramp_disabled" };
  if (opts.stage >= ACQUISITION_MAX_STAGE) return { eligible: false, reason: "max_stage" };
  if (opts.businessDaysInStage < ACQUISITION_MIN_BUSINESS_DAYS_PER_STAGE) {
    return { eligible: false, reason: "need_business_days" };
  }
  if (opts.sent < MIN_SAMPLE_FOR_RAMP) return { eligible: false, reason: "sample_too_small" };
  if (opts.complaintRate >= RAMP_COMPLAINT_MAX) return { eligible: false, reason: "complaint" };
  if (opts.bounceRate >= RAMP_BOUNCE_MAX || opts.unsubRate >= RAMP_UNSUB_MAX) {
    return { eligible: false, reason: "health_gate" };
  }
  if (opts.stage + 1 >= ACQUISITION_MAX_STAGE && opts.engagementOk === false) {
    return { eligible: false, reason: "need_click_or_signup_evidence" };
  }
  return { eligible: true, reason: "ok" };
}

export function shouldHardPause(opts: {
  sent: number;
  bounceRate: number;
  complaintRate: number;
  unsubRate: number;
  bounced?: number;
  unsubscribed?: number;
}): { pause: boolean; reason?: string } {
  if (opts.sent < MIN_SAMPLE_FOR_HARD) return { pause: false };
  if (opts.complaintRate >= HARD_COMPLAINT) return { pause: true, reason: "complaint" };

  const bounced =
    typeof opts.bounced === "number"
      ? opts.bounced
      : Math.round(opts.bounceRate * opts.sent);
  const unsubscribed =
    typeof opts.unsubscribed === "number"
      ? opts.unsubscribed
      : Math.round(opts.unsubRate * opts.sent);

  if (opts.bounceRate >= HARD_BOUNCE) {
    const enoughAbs = bounced >= MIN_ABS_FOR_HARD_BOUNCE;
    const largeSample = opts.sent >= MIN_SAMPLE_FOR_SINGLE_EVENT_HARD_BOUNCE;
    if (enoughAbs || largeSample) return { pause: true, reason: "bounce" };
  }
  if (opts.unsubRate >= HARD_UNSUB) {
    if (opts.sent >= MIN_SAMPLE_FOR_UNSUB_RATE_ONLY) {
      return { pause: true, reason: "unsub" };
    }
    // Small sample: rate alone is not enough — need absolute unsub floor.
    if (unsubscribed >= MIN_ABS_FOR_HARD_UNSUB_SMALL_SAMPLE) {
      return { pause: true, reason: "unsub" };
    }
  }
  return { pause: false };
}

/** Plain-language unsub safety line for owner reports / admin. */
export function formatUnsubSafetyExplanation(opts: {
  sent: number;
  unsubscribed: number;
  unsubRate: number;
}): string {
  const pct = `${(opts.unsubRate * 100).toFixed(2)}%`;
  const softPct = `${SOFT_UNSUB * 100}%`;
  const hardPct = `${HARD_UNSUB * 100}%`;
  const hard = shouldHardPause({
    sent: opts.sent,
    bounceRate: 0,
    complaintRate: 0,
    unsubRate: opts.unsubRate,
    bounced: 0,
    unsubscribed: opts.unsubscribed,
  });
  const softActive =
    opts.sent >= MIN_SAMPLE_FOR_HARD && opts.unsubRate > SOFT_UNSUB && !hard.pause;
  if (hard.pause) {
    return `${opts.unsubscribed} unsubscribes / ${opts.sent} sends = ${pct}. Hard pause active (rate ≥ ${hardPct}${
      opts.sent < MIN_SAMPLE_FOR_UNSUB_RATE_ONLY
        ? `; ≥${MIN_ABS_FOR_HARD_UNSUB_SMALL_SAMPLE} unsubscribes required below ${MIN_SAMPLE_FOR_UNSUB_RATE_ONLY} sends`
        : ""
    }).`;
  }
  if (softActive) {
    return `${opts.unsubscribed} unsubscribes / ${opts.sent} sends = ${pct}. Soft backoff active; hard pause requires ${MIN_ABS_FOR_HARD_UNSUB_SMALL_SAMPLE} unsubscribes until ${MIN_SAMPLE_FOR_UNSUB_RATE_ONLY} sends.`;
  }
  return `${opts.unsubscribed} unsubscribes / ${opts.sent} sends = ${pct}. Soft > ${softPct}; hard ≥ ${hardPct} (below ${MIN_SAMPLE_FOR_UNSUB_RATE_ONLY} sends also needs ≥${MIN_ABS_FOR_HARD_UNSUB_SMALL_SAMPLE} unsubscribes).`;
}

export function shouldReduceStage(opts: {
  sent: number;
  bounceRate: number;
  unsubRate: number;
}): boolean {
  if (opts.sent < MIN_SAMPLE_FOR_HARD) return false;
  return opts.bounceRate > SOFT_BOUNCE || opts.unsubRate > SOFT_UNSUB;
}
