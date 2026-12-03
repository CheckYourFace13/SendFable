/**
 * Controlled Casey cold-outreach angles.
 * Four differentiated messages — not dozens of near-identical category variants.
 * Sequence hard stop: INITIAL → FOLLOW_UP_1 → FOLLOW_UP_2.
 */

import type { TryBusinessType } from "@/lib/try-signup/config";
import { categoryToTryType } from "@/lib/try-signup/config";

export const OUTREACH_ANGLES = [
  "website_signup",
  "newsletter",
  "event_promo",
  "migration",
] as const;

export type OutreachAngle = (typeof OUTREACH_ANGLES)[number];

const MIGRATION_RE =
  /\b(mailchimp|mailerlite|brevo|constant\s*contact|klaviyo|campaign\s*monitor|getresponse|aweber|convertkit|kit\.com|activecampaign|hubspot|emma|moosend)\b/i;

const NEWSLETTER_RE =
  /\b(newsletter|email\s*list|mailing\s*list|subscribe\s*form|signup\s*form|email\s*signup)\b/i;

const EVENT_TYPES = new Set<TryBusinessType>(["band", "local"]);

export function selectOutreachAngle(input: {
  category?: string | null;
  claim?: string | null;
  evidence?: string | null;
}): OutreachAngle {
  const blob = `${input.claim || ""} ${input.evidence || ""}`.trim();
  if (blob && MIGRATION_RE.test(blob)) return "migration";
  if (blob && NEWSLETTER_RE.test(blob)) return "newsletter";
  const type = categoryToTryType(input.category);
  if (EVENT_TYPES.has(type) || /event|promo|festival|show\b/i.test(input.category || "")) {
    return "event_promo";
  }
  return "website_signup";
}

export function angleLabel(angle: OutreachAngle): string {
  switch (angle) {
    case "website_signup":
      return "A · Website signup opportunity";
    case "newsletter":
      return "B · Existing email/newsletter improvement";
    case "event_promo":
      return "C · Event/promotion business";
    case "migration":
      return "D · Migration opportunity";
  }
}
