import { platformFrom, sendEmail } from "@/lib/mailer";
import { prisma } from "@/lib/prisma";
import { appUrl } from "@/lib/utils";
import { trackEvent } from "@/lib/analytics";
import { ensureAnalyticsPersistence } from "@/lib/analytics-persist";
import {
  envInitialReactivationApproved,
  ensureLifecycleControl,
  lifecycleGeneralEnabled,
  lifecycleTestAllowlist,
  lifecycleTestMode,
} from "@/lib/lifecycle/control";
import { decideLifecycleEmail, loadSendHistory } from "@/lib/lifecycle/engine";
import { loadRealExternalRoster } from "@/lib/lifecycle/roster";
import { isStopConditionMet, renderLifecycleEmail } from "@/lib/lifecycle/templates";
import { signLifecycleUnsubToken } from "@/lib/lifecycle/token";
import type { LifecycleDecision, LifecycleUserSnapshot } from "@/lib/lifecycle/types";
import { maskEmail } from "@/lib/nurture";

export type LifecycleSendResult = {
  ok: boolean;
  status: "sent" | "blocked" | "failed" | "queued_preview";
  reason?: string;
  messageId?: string;
  decision?: LifecycleDecision;
};

async function persistLifecycleEvent(
  event:
    | "lifecycle_email_queued"
    | "lifecycle_email_sent"
    | "lifecycle_email_clicked"
    | "lifecycle_goal_completed",
  props: Record<string, string | number | boolean>
) {
  try {
    ensureAnalyticsPersistence();
    trackEvent(event, props, {});
  } catch {
    // fail open
  }
  try {
    await prisma.productAnalyticsEvent.create({
      data: {
        event,
        props,
      },
    });
  } catch {
    // fail open
  }
}

export async function sendLifecycleEmailToUser(
  snap: LifecycleUserSnapshot,
  opts: {
    dryRun?: boolean;
    /** Initial cohort send — requires approval flags */
    initialCohort?: boolean;
    now?: Date;
  } = {}
): Promise<LifecycleSendResult> {
  const now = opts.now ?? new Date();

  if (!lifecycleGeneralEnabled()) {
    return { ok: false, status: "blocked", reason: "lifecycle_disabled" };
  }

  if (lifecycleTestMode()) {
    const allow = lifecycleTestAllowlist();
    if (!allow.includes(snap.email.toLowerCase())) {
      return { ok: false, status: "blocked", reason: "not_on_allowlist" };
    }
  }

  if (opts.initialCohort) {
    const control = await ensureLifecycleControl();
    if (control.initialReactivationPaused || !control.initialReactivationApproved) {
      if (!envInitialReactivationApproved()) {
        return {
          ok: false,
          status: "queued_preview",
          reason: "initial_reactivation_awaiting_owner_approval",
        };
      }
    }
  }

  const history = await loadSendHistory(snap.userId, now);
  const decision = decideLifecycleEmail(snap, {
    now,
    ...history,
    isInitialCohort: opts.initialCohort,
  });

  if (decision.skip) {
    return {
      ok: false,
      status: "blocked",
      reason: decision.skipReason || decision.reason,
      decision,
    };
  }

  // Re-check live state before send
  const fresh = (await loadRealExternalRoster(now)).find((u) => u.userId === snap.userId);
  if (!fresh) {
    return { ok: false, status: "blocked", reason: "no_longer_real_external", decision };
  }
  if (isStopConditionMet(decision.templateId, fresh)) {
    await persistLifecycleEvent("lifecycle_goal_completed", {
      lifecycle_stage: fresh.stage,
      template_name: decision.templateId,
    });
    return { ok: false, status: "blocked", reason: "stop_condition_met", decision };
  }

  const unsub = appUrl(
    `/api/lifecycle/unsubscribe?token=${encodeURIComponent(signLifecycleUnsubToken(fresh.userId))}`
  );
  const rendered = renderLifecycleEmail(decision.templateId, fresh, unsub);

  await persistLifecycleEvent("lifecycle_email_queued", {
    lifecycle_stage: fresh.stage,
    template_name: decision.templateId,
  });

  if (opts.dryRun) {
    await prisma.lifecycleSendLog.create({
      data: {
        userId: fresh.userId,
        workspaceId: fresh.workspaceId,
        stage: fresh.stage,
        templateId: decision.templateId,
        status: "preview",
        recipientMask: maskEmail(fresh.email),
        meta: {
          subject: rendered.subject,
          cta: rendered.primaryCtaLabel,
          dryRun: true,
        },
      },
    });
    return { ok: true, status: "queued_preview", decision, reason: "dry_run" };
  }

  try {
    const result = await sendEmail({
      from: platformFrom("SendFable"),
      to: fresh.email,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      tags: {
        kind: "lifecycle",
        stage: fresh.stage,
        template: decision.templateId,
      },
      headers: {
        "List-Unsubscribe": `<${unsub}>`,
        "X-SendFable-Lifecycle": decision.templateId,
      },
    });

    await prisma.lifecycleSendLog.create({
      data: {
        userId: fresh.userId,
        workspaceId: fresh.workspaceId,
        stage: fresh.stage,
        templateId: decision.templateId,
        status: "sent",
        recipientMask: maskEmail(fresh.email),
        messageId: result.messageId,
        meta: {
          subject: rendered.subject,
          cta: rendered.primaryCtaLabel,
          initialCohort: !!opts.initialCohort,
        },
      },
    });

    await persistLifecycleEvent("lifecycle_email_sent", {
      lifecycle_stage: fresh.stage,
      template_name: decision.templateId,
    });

    return {
      ok: true,
      status: "sent",
      messageId: result.messageId,
      decision: {
        ...decision,
        subject: rendered.subject,
        primaryCtaLabel: rendered.primaryCtaLabel,
        primaryCtaPath: rendered.primaryCtaPath,
      },
    };
  } catch (err) {
    await prisma.lifecycleSendLog.create({
      data: {
        userId: fresh.userId,
        workspaceId: fresh.workspaceId,
        stage: fresh.stage,
        templateId: decision.templateId,
        status: "failed",
        recipientMask: maskEmail(fresh.email),
        meta: {
          error: err instanceof Error ? err.message.slice(0, 200) : "send_failed",
        },
      },
    });
    return { ok: false, status: "failed", reason: "send_failed", decision };
  }
}
