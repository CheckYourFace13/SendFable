import { stageToTemplate } from "@/lib/lifecycle/classify";
import { FIRST_REACTIVATION_BATCH_EMAILS } from "@/lib/lifecycle/first-batch";
import { loadRealExternalRoster } from "@/lib/lifecycle/roster";
import { renderLifecycleEmail } from "@/lib/lifecycle/templates";
import type { LifecycleUserSnapshot } from "@/lib/lifecycle/types";

export type OwnerEmailPreview = {
  order: number;
  email: string;
  business: string;
  stage: string;
  contactCount: number;
  campaigns: number;
  recommendedSubject: string;
  alternateSubjects: [string, string];
  fullBody: string;
  primaryCta: string;
  primaryCtaPath: string;
  secondaryCta: string;
  stopCondition: string;
  why: string;
  templateId: string;
};

function whyFor(snap: LifecycleUserSnapshot): string {
  switch (snap.stage) {
    case "HAS_CONTACTS_NO_SEND":
      return `Has ${snap.subscribedContacts || snap.contacts} contacts and a verified sender, but has never sent a real campaign.`;
    case "NEEDS_SENDER":
      return `Has ${snap.contacts} contacts imported, but sending is blocked until the from-address is verified.`;
    case "FIRST_SEND_COMPLETE":
      return `Already completed one campaign; the useful next step is a second send.`;
    case "DORMANT_SENDER":
      return `Previously sent ${snap.campaignsSent} campaigns and has been quiet — easiest return is reuse or Scribe.`;
    default:
      return snap.recommendedAction;
  }
}

/**
 * Build owner-reviewable copy for the curated first 5 (no send).
 */
export async function buildFirstFiveOwnerPreview(
  now = new Date()
): Promise<OwnerEmailPreview[]> {
  const roster = await loadRealExternalRoster(now);
  const byEmail = new Map(roster.map((u) => [u.email.toLowerCase(), u]));
  const out: OwnerEmailPreview[] = [];

  let order = 1;
  for (const email of FIRST_REACTIVATION_BATCH_EMAILS) {
    const snap = byEmail.get(email);
    if (!snap) {
      out.push({
        order,
        email,
        business: "(not found in real roster)",
        stage: "MISSING",
        contactCount: 0,
        campaigns: 0,
        recommendedSubject: "",
        alternateSubjects: ["", ""],
        fullBody: "SKIP — user not in real external roster",
        primaryCta: "—",
        primaryCtaPath: "",
        secondaryCta: "NONE",
        stopCondition: "n/a",
        why: "Email missing from production real-external filter",
        templateId: "",
      });
      order += 1;
      continue;
    }

    const templateId = stageToTemplate(snap.stage);
    if (!templateId) {
      out.push({
        order,
        email: snap.email,
        business: snap.workspaceName,
        stage: snap.stage,
        contactCount: snap.subscribedContacts || snap.contacts,
        campaigns: snap.campaignsSent,
        recommendedSubject: "",
        alternateSubjects: ["", ""],
        fullBody: "SKIP — no lifecycle template for stage",
        primaryCta: "—",
        primaryCtaPath: "",
        secondaryCta: "NONE",
        stopCondition: "n/a",
        why: whyFor(snap),
        templateId: "",
      });
      order += 1;
      continue;
    }

    const rendered = renderLifecycleEmail(
      templateId,
      snap,
      "https://sendfable.com/api/lifecycle/unsubscribe?token=preview"
    );

    out.push({
      order,
      email: snap.email,
      business: snap.workspaceName,
      stage: snap.stage,
      contactCount: snap.subscribedContacts || snap.contacts,
      campaigns: snap.campaignsSent,
      recommendedSubject: rendered.subject,
      alternateSubjects: rendered.alternateSubjects,
      fullBody: rendered.bodyText,
      primaryCta: rendered.primaryCtaLabel,
      primaryCtaPath: rendered.primaryCtaPath,
      secondaryCta: rendered.secondaryCtaLabel
        ? `${rendered.secondaryCtaLabel} → ${rendered.secondaryCtaPath}`
        : "NONE",
      stopCondition: rendered.stopCondition,
      why: whyFor(snap),
      templateId,
    });
    order += 1;
  }

  return out;
}
