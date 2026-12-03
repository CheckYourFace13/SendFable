import { prisma } from "@/lib/prisma";
import { stageToTemplate } from "@/lib/lifecycle/classify";
import {
  LIFECYCLE_FIRST_FOLLOWUP_DAYS,
  LIFECYCLE_MAX_PER_30_DAYS,
  LIFECYCLE_MAX_PER_5_DAYS,
  LIFECYCLE_SIGNED_UP_IDLE_HOURS,
  type LifecycleDecision,
  type LifecycleTemplateId,
  type LifecycleUserSnapshot,
} from "@/lib/lifecycle/types";
import { firstBatchRank } from "@/lib/lifecycle/first-batch";
import { renderLifecycleEmail } from "@/lib/lifecycle/templates";

const TEMPLATE_PRIORITY: LifecycleTemplateId[] = [
  "checkout_abandoned",
  "scribe_draft_pending",
  "sender_unverified",
  "contacts_no_campaign",
  "signed_up_idle",
  "verified_no_audience",
  "first_campaign_followup",
  "dormant_sender",
  "signup_tool_nudge",
];

function hoursSince(d: Date, now: Date): number {
  return (now.getTime() - d.getTime()) / (60 * 60 * 1000);
}

/**
 * Decide the single most useful lifecycle email for this user — or skip.
 */
export function decideLifecycleEmail(
  snap: LifecycleUserSnapshot,
  opts: {
    now?: Date;
    sentTemplateIds?: Set<string>;
    lifecycleSendsLast5d?: number;
    lifecycleSendsLast30d?: number;
    isInitialCohort?: boolean;
  } = {}
): LifecycleDecision {
  const now = opts.now ?? new Date();
  const templateId = stageToTemplate(snap.stage);

  const base = {
    userId: snap.userId,
    workspaceId: snap.workspaceId,
    email: snap.email,
    workspaceName: snap.workspaceName,
    stage: snap.stage,
  };

  if (snap.lifecycleUnsubscribedAt) {
    return {
      ...base,
      templateId: templateId || "signed_up_idle",
      subject: "",
      primaryCtaLabel: "",
      primaryCtaPath: "",
      reason: "unsubscribed",
      skip: true,
      skipReason: "lifecycle_unsubscribed",
    };
  }

  if (snap.lifecycleMutedUntil && snap.lifecycleMutedUntil > now) {
    return {
      ...base,
      templateId: templateId || "signed_up_idle",
      subject: "",
      primaryCtaLabel: "",
      primaryCtaPath: "",
      reason: "muted",
      skip: true,
      skipReason: "lifecycle_muted",
    };
  }

  if (snap.paid && snap.stage === "CHECKOUT_ABANDONED") {
    return {
      ...base,
      templateId: "checkout_abandoned",
      subject: "",
      primaryCtaLabel: "",
      primaryCtaPath: "",
      reason: "already_paid",
      skip: true,
      skipReason: "paid",
    };
  }

  if (!templateId) {
    return {
      ...base,
      templateId: "signed_up_idle",
      subject: "",
      primaryCtaLabel: "",
      primaryCtaPath: "",
      reason: "no_template_for_stage",
      skip: true,
      skipReason: "active_or_no_nudge",
    };
  }

  // Timing gates
  if (templateId === "signed_up_idle") {
    if (hoursSince(snap.signupAt, now) < LIFECYCLE_SIGNED_UP_IDLE_HOURS) {
      return {
        ...base,
        templateId,
        subject: "",
        primaryCtaLabel: "",
        primaryCtaPath: "",
        reason: "too_new",
        skip: true,
        skipReason: "account_younger_than_24h",
      };
    }
  }

  if (templateId === "first_campaign_followup" && snap.lastCampaignAt) {
    if (snap.daysSinceActivity < LIFECYCLE_FIRST_FOLLOWUP_DAYS) {
      // still allow if last campaign was >= followup days ago
      const daysSinceCamp = Math.floor(
        (now.getTime() - snap.lastCampaignAt.getTime()) / (24 * 60 * 60 * 1000)
      );
      if (daysSinceCamp < LIFECYCLE_FIRST_FOLLOWUP_DAYS) {
        return {
          ...base,
          templateId,
          subject: "",
          primaryCtaLabel: "",
          primaryCtaPath: "",
          reason: "awaiting_followup_window",
          skip: true,
          skipReason: "first_send_too_recent",
        };
      }
    }
  }

  // Checkout abandoned: max ONE lifecycle reminder ever
  if (templateId === "checkout_abandoned") {
    if (opts.sentTemplateIds?.has("checkout_abandoned")) {
      return {
        ...base,
        templateId,
        subject: "",
        primaryCtaLabel: "",
        primaryCtaPath: "",
        reason: "checkout_already_reminded",
        skip: true,
        skipReason: "checkout_one_reminder_max",
      };
    }
  }

  // Signup tool: do not repeatedly email this stage
  if (templateId === "signup_tool_nudge") {
    if (opts.sentTemplateIds?.has("signup_tool_nudge")) {
      return {
        ...base,
        templateId,
        subject: "",
        primaryCtaLabel: "",
        primaryCtaPath: "",
        reason: "signup_tool_already_nudged",
        skip: true,
        skipReason: "signup_tool_one_nudge_max",
      };
    }
  }

  // Don't re-send the same template while still in the same stage
  if (opts.sentTemplateIds?.has(templateId)) {
    // Allow dormant / first-followup only if enough time passed — handled by frequency caps
    if (
      templateId !== "dormant_sender" &&
      templateId !== "first_campaign_followup"
    ) {
      return {
        ...base,
        templateId,
        subject: "",
        primaryCtaLabel: "",
        primaryCtaPath: "",
        reason: "template_already_sent",
        skip: true,
        skipReason: "duplicate_template",
      };
    }
  }

  const sends5 = opts.lifecycleSendsLast5d ?? 0;
  const sends30 = opts.lifecycleSendsLast30d ?? 0;
  if (sends5 >= LIFECYCLE_MAX_PER_5_DAYS) {
    return {
      ...base,
      templateId,
      subject: "",
      primaryCtaLabel: "",
      primaryCtaPath: "",
      reason: "frequency_5d",
      skip: true,
      skipReason: "max_1_per_5_days",
    };
  }
  if (sends30 >= LIFECYCLE_MAX_PER_30_DAYS) {
    return {
      ...base,
      templateId,
      subject: "",
      primaryCtaLabel: "",
      primaryCtaPath: "",
      reason: "frequency_30d",
      skip: true,
      skipReason: "max_3_per_30_days",
    };
  }

  const rendered = renderLifecycleEmail(templateId, snap, "https://sendfable.com/api/lifecycle/unsubscribe");
  return {
    ...base,
    templateId,
    subject: rendered.subject,
    primaryCtaLabel: rendered.primaryCtaLabel,
    primaryCtaPath: rendered.primaryCtaPath,
    reason: snap.recommendedAction,
  };
}

export async function loadSendHistory(
  userId: string,
  now = new Date()
): Promise<{
  sentTemplateIds: Set<string>;
  lifecycleSendsLast5d: number;
  lifecycleSendsLast30d: number;
}> {
  const since30 = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const since5 = new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000);
  const rows = await prisma.lifecycleSendLog.findMany({
    where: { userId, status: "sent" },
    select: { templateId: true, createdAt: true },
  });
  const sentTemplateIds = new Set<string>(rows.map((r) => r.templateId));
  const lifecycleSendsLast5d = rows.filter((r) => r.createdAt >= since5).length;
  const lifecycleSendsLast30d = rows.filter((r) => r.createdAt >= since30).length;
  return { sentTemplateIds, lifecycleSendsLast5d, lifecycleSendsLast30d };
}

/**
 * Priority sort for initial reactivation queue.
 * Owner first-batch emails win, then template priority.
 */
export function sortReactivationQueue(
  decisions: LifecycleDecision[]
): LifecycleDecision[] {
  return [...decisions].sort((a, b) => {
    const batch = firstBatchRank(a.email) - firstBatchRank(b.email);
    if (batch !== 0) return batch;
    const ai = TEMPLATE_PRIORITY.indexOf(a.templateId);
    const bi = TEMPLATE_PRIORITY.indexOf(b.templateId);
    return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
  });
}
