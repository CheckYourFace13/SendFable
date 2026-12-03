import { appUrl } from "@/lib/utils";
import type { LifecycleTemplateId, LifecycleUserSnapshot } from "@/lib/lifecycle/types";

export type RenderedLifecycleEmail = {
  templateId: LifecycleTemplateId;
  subject: string;
  alternateSubjects: [string, string];
  html: string;
  text: string;
  /** Plain body for owner review (no HTML shell). */
  bodyText: string;
  primaryCtaLabel: string;
  primaryCtaPath: string;
  secondaryCtaLabel: string | null;
  secondaryCtaPath: string | null;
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
  const raw = (name || "").trim();
  const parts = raw.split(/\s+/).filter(Boolean);
  // Prefer a short personal name; skip org-style multi-word labels.
  if (parts.length >= 1 && parts.length <= 2) {
    const token = parts[0]!;
    if (
      /^[A-Za-z][A-Za-z'-]{1,39}$/.test(token) &&
      !/^(face|test|user|admin|worker|my)$/i.test(token)
    ) {
      return esc(token);
    }
  }
  const ws = (workspaceName || "").trim();
  if (
    ws &&
    !/workspace/i.test(ws) &&
    !/^my\b/i.test(ws) &&
    /^[A-Za-z][A-Za-z0-9'& -]{1,60}$/.test(ws)
  ) {
    // Short brand workspace ("bakers", "Progenetix", "Mutual Mad")
    if (ws.split(/\s+/).length <= 3) return esc(ws.slice(0, 40));
  }
  return "there";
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

const SENDERS_PATH = "/settings/senders";
const CAMPAIGN_NEW_PATH = "/campaigns/new";
const CAMPAIGNS_PATH = "/campaigns";
const SCRIBE_PATH = "/scribe";

export function renderLifecycleEmail(
  templateId: LifecycleTemplateId,
  snap: LifecycleUserSnapshot,
  unsubUrl: string
): RenderedLifecycleEmail {
  const name = firstName(snap.name, snap.workspaceName);
  const n = snap.subscribedContacts > 0 ? snap.subscribedContacts : snap.contacts;

  switch (templateId) {
    case "signed_up_idle": {
      const subject = "Your first SendFable step";
      const alts: [string, string] = [
        "Verify your sending email",
        "One setup step left",
      ];
      const cta = "Verify your sending email";
      const bodyText = [
        `Hi ${name},`,
        ``,
        `Your workspace is ready. The useful next step is verifying the email address you'll send from.`,
        ``,
        cta,
      ].join("\n");
      const body =
        p(`Hi ${name},`) +
        p(`Your workspace is ready. The useful next step is verifying the email address you'll send from.`) +
        btn(appUrl(SENDERS_PATH), cta) +
        link(appUrl("/forms"), "Or try a Signup Tool");
      return {
        templateId,
        subject,
        alternateSubjects: alts,
        html: shell(subject, body, unsubUrl),
        text: `${bodyText}\n${appUrl(SENDERS_PATH)}\n`,
        bodyText,
        primaryCtaLabel: cta,
        primaryCtaPath: SENDERS_PATH,
        secondaryCtaLabel: "Or try a Signup Tool",
        secondaryCtaPath: "/forms",
        stopCondition: "sender_verified_or_contacts_or_signup_tool",
      };
    }
    case "sender_unverified": {
      const hasList = n > 0;
      const subject = hasList
        ? `One step before you can email your ${n} contacts`
        : "One step before you can send";
      const alts: [string, string] = hasList
        ? [
            `Verify your sender to reach ${n} contacts`,
            `Your ${n} contacts are waiting on one step`,
          ]
        : ["Verify your sending email", "Finish sender verification"];
      const cta = "Verify sending email";
      const bodyText = hasList
        ? [
            `Hi ${name},`,
            ``,
            `You already have ${n} contacts in SendFable. One step is blocking your first send: verify the email address you'll send from.`,
            ``,
            cta,
          ].join("\n")
        : [
            `Hi ${name},`,
            ``,
            `SendFable can't deliver campaigns until a sending email is verified.`,
            ``,
            cta,
          ].join("\n");
      const body = hasList
        ? p(`Hi ${name},`) +
          p(
            `You already have ${n} contacts in SendFable. One step is blocking your first send: verify the email address you'll send from.`
          ) +
          btn(appUrl(SENDERS_PATH), cta)
        : p(`Hi ${name},`) +
          p(`SendFable can't deliver campaigns until a sending email is verified.`) +
          btn(appUrl(SENDERS_PATH), cta);
      return {
        templateId,
        subject,
        alternateSubjects: alts,
        html: shell(subject, body, unsubUrl),
        text: `${bodyText}\n${appUrl(SENDERS_PATH)}\n`,
        bodyText,
        primaryCtaLabel: cta,
        primaryCtaPath: SENDERS_PATH,
        secondaryCtaLabel: null,
        secondaryCtaPath: null,
        stopCondition: "sender_verified",
      };
    }
    case "verified_no_audience": {
      const subject = "Add people to email";
      const alts: [string, string] = [
        "Import contacts or add a Signup Tool",
        "Your sender is verified — next is your list",
      ];
      const cta = "Import contacts";
      const bodyText = [
        `Hi ${name},`,
        ``,
        `Your sender is verified. Next, import contacts or put a Signup Tool on your site.`,
        ``,
        cta,
      ].join("\n");
      const body =
        p(`Hi ${name},`) +
        p(`Your sender is verified. Next, import contacts or put a Signup Tool on your site.`) +
        btn(appUrl("/contacts"), cta) +
        link(appUrl("/forms"), "Put a Signup Tool on your website");
      return {
        templateId,
        subject,
        alternateSubjects: alts,
        html: shell(subject, body, unsubUrl),
        text: `${bodyText}\n${appUrl("/contacts")}\n`,
        bodyText,
        primaryCtaLabel: cta,
        primaryCtaPath: "/contacts",
        secondaryCtaLabel: "Put a Signup Tool on your website",
        secondaryCtaPath: "/forms",
        stopCondition: "contacts_or_signup_tool_published",
      };
    }
    case "contacts_no_campaign": {
      const subject = `Your ${n} contacts are ready`;
      const alts: [string, string] = [
        `You already have ${n} people in SendFable`,
        `Create your first campaign for ${n} contacts`,
      ];
      const cta = "Create your first campaign";
      const secondary = snap.testSent ? "Let Scribe draft it" : "Use Scribe to write the draft";
      const lead = snap.testSent
        ? `You already have ${n} people in SendFable. The hard part is done.`
        : `Your ${n} contacts are ready whenever you are.`;
      const follow = snap.testSent
        ? `When you're ready, create a campaign and send — or let Scribe draft it for you.`
        : `Create a campaign when you want, or use Scribe to write the draft.`;
      const bodyText = [
        `Hi ${name},`,
        ``,
        lead,
        ``,
        follow,
        ``,
        cta,
      ].join("\n");
      const body =
        p(`Hi ${name},`) +
        p(lead) +
        p(follow) +
        btn(appUrl(CAMPAIGN_NEW_PATH), cta) +
        link(appUrl(SCRIBE_PATH), secondary);
      return {
        templateId,
        subject,
        alternateSubjects: alts,
        html: shell(subject, body, unsubUrl),
        text: `${bodyText}\n${appUrl(CAMPAIGN_NEW_PATH)}\nScribe: ${appUrl(SCRIBE_PATH)}\n`,
        bodyText,
        primaryCtaLabel: cta,
        primaryCtaPath: CAMPAIGN_NEW_PATH,
        secondaryCtaLabel: secondary,
        secondaryCtaPath: SCRIBE_PATH,
        stopCondition: "first_campaign_sent",
      };
    }
    case "first_campaign_followup": {
      const subject = "Ready for your next SendFable campaign?";
      const alts: [string, string] = [
        "Your next campaign should be faster",
        "Send your second campaign",
      ];
      const cta = "Create your next campaign";
      const secondary = "Or let Scribe draft it";
      const bodyText = [
        `Hi ${name},`,
        ``,
        `You've already sent your first campaign. Sending the next one should be faster.`,
        ``,
        `Reuse the previous campaign, or let Scribe draft the next one.`,
        ``,
        cta,
      ].join("\n");
      const body =
        p(`Hi ${name},`) +
        p(`You've already sent your first campaign. Sending the next one should be faster.`) +
        p(`Reuse the previous campaign, or let Scribe draft the next one.`) +
        btn(appUrl(CAMPAIGN_NEW_PATH), cta) +
        link(appUrl(SCRIBE_PATH), secondary);
      return {
        templateId,
        subject,
        alternateSubjects: alts,
        html: shell(subject, body, unsubUrl),
        text: `${bodyText}\n${appUrl(CAMPAIGN_NEW_PATH)}\n`,
        bodyText,
        primaryCtaLabel: cta,
        primaryCtaPath: CAMPAIGN_NEW_PATH,
        secondaryCtaLabel: secondary,
        secondaryCtaPath: SCRIBE_PATH,
        stopCondition: "second_campaign_sent_or_return",
      };
    }
    case "dormant_sender": {
      const subject = "Your next campaign can start from the last one";
      const alts: [string, string] = [
        `You've already sent ${snap.campaignsSent} SendFable campaigns`,
        "Reuse a past campaign or start with Scribe",
      ];
      const cta = "Create your next campaign";
      const secondary = "Or use Scribe";
      const bodyText = [
        `Hi ${name},`,
        ``,
        `You've already used SendFable to send ${snap.campaignsSent} campaigns.`,
        ``,
        `When you're ready, reuse an earlier campaign or let Scribe draft the next one.`,
        ``,
        cta,
      ].join("\n");
      const body =
        p(`Hi ${name},`) +
        p(`You've already used SendFable to send ${snap.campaignsSent} campaigns.`) +
        p(`When you're ready, reuse an earlier campaign or let Scribe draft the next one.`) +
        btn(appUrl(CAMPAIGN_NEW_PATH), cta) +
        link(appUrl(SCRIBE_PATH), secondary) +
        link(appUrl(CAMPAIGNS_PATH), "Reuse an earlier campaign");
      return {
        templateId,
        subject,
        alternateSubjects: alts,
        html: shell(subject, body, unsubUrl),
        text: `${bodyText}\n${appUrl(CAMPAIGN_NEW_PATH)}\nScribe: ${appUrl(SCRIBE_PATH)}\n`,
        bodyText,
        primaryCtaLabel: cta,
        primaryCtaPath: CAMPAIGN_NEW_PATH,
        secondaryCtaLabel: secondary,
        secondaryCtaPath: SCRIBE_PATH,
        stopCondition: "user_returned_or_campaign_sent",
      };
    }
    case "signup_tool_nudge": {
      const path = snap.signupToolContacts > 0 ? CAMPAIGN_NEW_PATH : "/forms";
      const subject =
        snap.signupToolContacts > 0
          ? "Your Signup Tool is collecting contacts"
          : "One tip for your Signup Tool";
      const alts: [string, string] = [
        "Your Signup Tool is live",
        "Place your Signup Tool where people already visit",
      ];
      const cta =
        snap.signupToolContacts > 0 ? "Send to new contacts" : "Open Signup Tools";
      const bodyText =
        snap.signupToolContacts > 0
          ? [
              `Hi ${name},`,
              ``,
              `Your Signup Tool has added ${snap.signupToolContacts} contact${snap.signupToolContacts === 1 ? "" : "s"}. Ready to email them?`,
              ``,
              cta,
            ].join("\n")
          : [
              `Hi ${name},`,
              ``,
              `Your Signup Tool is published. Place it on a page people already visit — homepage, booking confirmation, or footer.`,
              ``,
              cta,
            ].join("\n");
      const body =
        p(`Hi ${name},`) +
        (snap.signupToolContacts > 0
          ? p(
              `Your Signup Tool has added ${snap.signupToolContacts} contact${snap.signupToolContacts === 1 ? "" : "s"}. Ready to email them?`
            )
          : p(
              `Your Signup Tool is published. Place it on a page people already visit — homepage, booking confirmation, or footer.`
            )) +
        btn(appUrl(path), cta);
      return {
        templateId,
        subject,
        alternateSubjects: alts,
        html: shell(subject, body, unsubUrl),
        text: `${bodyText}\n${appUrl(path)}\n`,
        bodyText,
        primaryCtaLabel: cta,
        primaryCtaPath: path,
        secondaryCtaLabel: null,
        secondaryCtaPath: null,
        stopCondition: "campaign_sent_or_already_nudged",
      };
    }
    case "scribe_draft_pending": {
      const subject = "Your Scribe draft is waiting";
      const alts: [string, string] = [
        "Review your Scribe draft",
        "Finish the draft Scribe started",
      ];
      const cta = "Review your Scribe draft";
      const bodyText = [
        `Hi ${name},`,
        ``,
        `Scribe drafted something for your workspace. Open it, edit if you want, then send or schedule.`,
        ``,
        cta,
      ].join("\n");
      const body =
        p(`Hi ${name},`) +
        p(`Scribe drafted something for your workspace. Open it, edit if you want, then send or schedule.`) +
        btn(appUrl(SCRIBE_PATH), cta);
      return {
        templateId,
        subject,
        alternateSubjects: alts,
        html: shell(subject, body, unsubUrl),
        text: `${bodyText}\n${appUrl(SCRIBE_PATH)}\n`,
        bodyText,
        primaryCtaLabel: cta,
        primaryCtaPath: SCRIBE_PATH,
        secondaryCtaLabel: null,
        secondaryCtaPath: null,
        stopCondition: "scribe_draft_acted_on",
      };
    }
    case "checkout_abandoned": {
      const plan = snap.checkoutPlan ? esc(snap.checkoutPlan) : "your selected plan";
      const subject = "Your SendFable plan is still waiting";
      const alts: [string, string] = [
        "Continue checkout when you're ready",
        "Finish setting up your plan",
      ];
      const cta = "Continue checkout";
      const bodyText = [
        `Hi ${name},`,
        ``,
        `You started checkout for ${plan}. You can finish whenever you're ready — nothing changes until you confirm.`,
        ``,
        cta,
      ].join("\n");
      const body =
        p(`Hi ${name},`) +
        p(
          `You started checkout for ${plan}. You can finish whenever you're ready — nothing changes until you confirm.`
        ) +
        btn(appUrl("/billing"), cta);
      return {
        templateId,
        subject,
        alternateSubjects: alts,
        html: shell(subject, body, unsubUrl),
        text: `${bodyText}\n${appUrl("/billing")}\n`,
        bodyText,
        primaryCtaLabel: cta,
        primaryCtaPath: "/billing",
        secondaryCtaLabel: null,
        secondaryCtaPath: null,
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
