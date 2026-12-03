import { appUrl } from "@/lib/utils";
import type { LifecycleTemplateId, LifecycleUserSnapshot } from "@/lib/lifecycle/types";

export type RenderedLifecycleEmail = {
  templateId: LifecycleTemplateId;
  subject: string;
  html: string;
  text: string;
  primaryCtaLabel: string;
  primaryCtaPath: string;
  stopCondition: string;
};

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function firstName(name: string | null, workspaceName: string): string {
  const raw = (name || workspaceName || "").trim();
  if (!raw) return "there";
  return esc(raw.split(/\s+/)[0]!.slice(0, 40));
}

function shell(title: string, body: string, unsubUrl: string): string {
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;padding:0;background:#f8fafc;font-family:Georgia,'Times New Roman',serif;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;padding:28px 16px;">
<tr><td align="center">
<table role="presentation" width="480" cellpadding="0" cellspacing="0" style="max-width:480px;width:100%;">
<tr><td style="padding-bottom:20px;text-align:center;font-family:Inter,Arial,sans-serif;font-size:18px;font-weight:700;color:#111827;letter-spacing:-0.02em;">
  Send<span style="color:#0f766e;">Fable</span>
</td></tr>
<tr><td style="background:#fff;border:1px solid #e5e7eb;border-radius:10px;padding:28px;font-family:Inter,Arial,sans-serif;">
  <h1 style="margin:0 0 14px;font-size:17px;font-weight:600;color:#111827;">${title}</h1>
  ${body}
</td></tr>
<tr><td style="padding-top:20px;text-align:center;font-size:12px;color:#9ca3af;font-family:Inter,Arial,sans-serif;">
  SendFable · <a href="${unsubUrl}" style="color:#9ca3af;">Unsubscribe from setup emails</a>
  · <a href="${appUrl("/privacy")}" style="color:#9ca3af;">Privacy</a>
</td></tr>
</table>
</td></tr></table>
</body></html>`;
}

function p(text: string): string {
  return `<p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#374151;">${text}</p>`;
}

function btn(href: string, label: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:20px 0 8px;"><tr><td style="border-radius:8px;background:#0f766e;">
  <a href="${href}" style="display:inline-block;padding:11px 22px;font-size:14px;font-weight:600;color:#fff;text-decoration:none;border-radius:8px;">${esc(label)}</a>
</td></tr></table>`;
}

function link(href: string, label: string): string {
  return `<p style="margin:8px 0 0;font-size:13px;"><a href="${href}" style="color:#0f766e;">${esc(label)}</a></p>`;
}

export function renderLifecycleEmail(
  templateId: LifecycleTemplateId,
  snap: LifecycleUserSnapshot,
  unsubUrl: string
): RenderedLifecycleEmail {
  const name = firstName(snap.name, snap.workspaceName);
  const ws = esc(snap.workspaceName.slice(0, 80));

  switch (templateId) {
    case "signed_up_idle": {
      const path = "/settings/identities";
      const subject = "Your first SendFable step";
      const cta = "Verify your sending email";
      const body =
        p(`Hi ${name},`) +
        p(`Your ${ws} workspace is ready. The one step that unlocks sending is verifying your from-address.`) +
        btn(appUrl(path), cta) +
        link(appUrl("/forms"), "Or try a Signup Tool");
      return {
        templateId,
        subject,
        html: shell(subject, body, unsubUrl),
        text: `Hi ${name},\n\nVerify your sending email: ${appUrl(path)}\nOr try a Signup Tool: ${appUrl("/forms")}\n`,
        primaryCtaLabel: cta,
        primaryCtaPath: path,
        stopCondition: "sender_verified_or_contacts_or_signup_tool",
      };
    }
    case "sender_unverified": {
      const path = "/settings/identities";
      const subject = "One step before you can send";
      const cta = "Verify sending email";
      const body =
        p(`Hi ${name},`) +
        p(`You're close — SendFable can't deliver campaigns until a sending email is verified for ${ws}.`) +
        btn(appUrl(path), cta);
      return {
        templateId,
        subject,
        html: shell(subject, body, unsubUrl),
        text: `Hi ${name},\n\nVerify sending email: ${appUrl(path)}\n`,
        primaryCtaLabel: cta,
        primaryCtaPath: path,
        stopCondition: "sender_verified",
      };
    }
    case "verified_no_audience": {
      const path = "/contacts";
      const subject = "Add people to email";
      const cta = "Import contacts";
      const body =
        p(`Hi ${name},`) +
        p(`Your sender is verified. Next, give ${ws} an audience — import a list, or put a Signup Tool on your site.`) +
        btn(appUrl(path), cta) +
        link(appUrl("/forms"), "Put a Signup Tool on your website");
      return {
        templateId,
        subject,
        html: shell(subject, body, unsubUrl),
        text: `Hi ${name},\n\nImport contacts: ${appUrl(path)}\nSignup Tool: ${appUrl("/forms")}\n`,
        primaryCtaLabel: cta,
        primaryCtaPath: path,
        stopCondition: "contacts_or_signup_tool_published",
      };
    }
    case "contacts_no_campaign": {
      const path = "/campaigns/new";
      const n = snap.subscribedContacts;
      const subject = "Your contacts are ready";
      const cta = "Create your first campaign";
      const body =
        p(`Hi ${name},`) +
        p(`You have ${n} contact${n === 1 ? "" : "s"} ready to reach in ${ws}.`) +
        btn(appUrl(path), cta) +
        link(appUrl("/scribe"), "Or try Scribe");
      return {
        templateId,
        subject,
        html: shell(subject, body, unsubUrl),
        text: `Hi ${name},\n\nYou have ${n} contacts ready.\nCreate your first campaign: ${appUrl(path)}\n`,
        primaryCtaLabel: cta,
        primaryCtaPath: path,
        stopCondition: "first_campaign_sent",
      };
    }
    case "first_campaign_followup": {
      const path = "/campaigns/new";
      const subject = "Ready for the next one?";
      const cta = "Create next campaign";
      const body =
        p(`Hi ${name},`) +
        p(`You've sent your first campaign from ${ws}. The next one is easier — reuse it, start from a template, or let Scribe draft.`) +
        btn(appUrl(path), cta);
      return {
        templateId,
        subject,
        html: shell(subject, body, unsubUrl),
        text: `Hi ${name},\n\nCreate next campaign: ${appUrl(path)}\n`,
        primaryCtaLabel: cta,
        primaryCtaPath: path,
        stopCondition: "second_campaign_sent_or_return",
      };
    }
    case "dormant_sender": {
      const path = "/scribe";
      const subject = "Pick up where you left off";
      const cta = "Use Scribe";
      const body =
        p(`Hi ${name},`) +
        p(`You've already sent ${snap.campaignsSent} campaigns with SendFable. When you're ready, reuse a previous campaign, start from a template, or let Scribe draft the next one.`) +
        btn(appUrl(path), cta) +
        link(appUrl("/campaigns"), "Reuse a previous campaign");
      return {
        templateId,
        subject,
        html: shell(subject, body, unsubUrl),
        text: `Hi ${name},\n\nYou've sent ${snap.campaignsSent} campaigns.\nUse Scribe: ${appUrl(path)}\n`,
        primaryCtaLabel: cta,
        primaryCtaPath: path,
        stopCondition: "user_returned_or_campaign_sent",
      };
    }
    case "signup_tool_nudge": {
      const path = snap.signupToolContacts > 0 ? "/campaigns/new" : "/forms";
      const subject =
        snap.signupToolContacts > 0
          ? "Your Signup Tool is collecting contacts"
          : "One tip for your Signup Tool";
      const cta =
        snap.signupToolContacts > 0 ? "Send to new contacts" : "Open Signup Tools";
      const body =
        p(`Hi ${name},`) +
        (snap.signupToolContacts > 0
          ? p(
              `Your Signup Tool has added ${snap.signupToolContacts} contact${snap.signupToolContacts === 1 ? "" : "s"}. Ready to email them?`
            )
          : p(
              `Your Signup Tool is published. Place it on a page people already visit — homepage, booking confirmation, or footer — so new subscribers can find it.`
            )) +
        btn(appUrl(path), cta);
      return {
        templateId,
        subject,
        html: shell(subject, body, unsubUrl),
        text: `Hi ${name},\n\n${cta}: ${appUrl(path)}\n`,
        primaryCtaLabel: cta,
        primaryCtaPath: path,
        stopCondition: "campaign_sent_or_already_nudged",
      };
    }
    case "scribe_draft_pending": {
      const path = "/scribe";
      const subject = "Your Scribe draft is waiting";
      const cta = "Review your Scribe draft";
      const body =
        p(`Hi ${name},`) +
        p(`Scribe drafted something for ${ws}. Open it, edit if you want, then send or schedule.`) +
        btn(appUrl(path), cta);
      return {
        templateId,
        subject,
        html: shell(subject, body, unsubUrl),
        text: `Hi ${name},\n\nReview your Scribe draft: ${appUrl(path)}\n`,
        primaryCtaLabel: cta,
        primaryCtaPath: path,
        stopCondition: "scribe_draft_acted_on",
      };
    }
    case "checkout_abandoned": {
      const path = "/billing";
      const plan = snap.checkoutPlan ? esc(snap.checkoutPlan) : "your selected plan";
      const subject = "Your SendFable plan is still waiting";
      const cta = "Continue checkout";
      const body =
        p(`Hi ${name},`) +
        p(`You started checkout for ${plan}. You can finish whenever you're ready — nothing changes until you confirm.`) +
        btn(appUrl(path), cta);
      return {
        templateId,
        subject,
        html: shell(subject, body, unsubUrl),
        text: `Hi ${name},\n\nContinue checkout: ${appUrl(path)}\n`,
        primaryCtaLabel: cta,
        primaryCtaPath: path,
        stopCondition: "paid_or_checkout_completed",
      };
    }
  }
}

/** True when the snapshot already satisfied the template's goal (pre-send recheck). */
export function isStopConditionMet(
  templateId: LifecycleTemplateId,
  snap: LifecycleUserSnapshot
): boolean {
  switch (templateId) {
    case "signed_up_idle":
      return (
        snap.senderVerified ||
        snap.contacts > 0 ||
        snap.signupToolPublished
      );
    case "sender_unverified":
      return snap.senderVerified;
    case "verified_no_audience":
      return snap.contacts > 0 || snap.signupToolPublished;
    case "contacts_no_campaign":
      return snap.campaignsSent >= 1;
    case "first_campaign_followup":
      return snap.campaignsSent >= 2 || snap.daysSinceActivity < 2;
    case "dormant_sender":
      return snap.daysSinceActivity < 7 || snap.emailsSent30d > 0;
    case "signup_tool_nudge":
      return !snap.signupToolPublished || snap.campaignsSent >= 1;
    case "scribe_draft_pending":
      return snap.scribeAwaitingApproval === 0;
    case "checkout_abandoned":
      return snap.paid || !snap.checkoutStarted;
    default:
      return true;
  }
}
