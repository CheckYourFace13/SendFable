/**
 * Client analytics facade — first-party beacon + optional GA4.
 * Never sends PII (emails, phones, contact data) to GA4.
 * Free-text / feedback notes can be first-party only via `{ ga4: false }`.
 */

"use client";

import { trackClientEvent as trackFirstParty } from "@/components/marketing/marketing-analytics";
import { getGaMeasurementId, trackGa4Event } from "@/lib/ga4";

export type TrackProps = Record<string, string | number | boolean | undefined>;

const DEDUPE = new Map<string, number>();
const DEDUPE_MS = 2_000;
/** Longer window for once-per-account style milestones. */
const MILESTONE_DEDUPE_MS = 60_000;
const MILESTONE_EVENTS = new Set([
  "sign_up",
  "signup_complete",
  "signup_completed",
  "account_created",
  "purchase",
  "checkout_completed",
  "subscription_started",
  "first_campaign_sent",
  "sender_verified",
]);

/** Events / prop keys that must never reach GA4. */
const GA4_BLOCKED_EVENTS = new Set(["feedback_note_text"]);

function shouldDedupe(key: string, event: string): boolean {
  const now = Date.now();
  const windowMs = MILESTONE_EVENTS.has(event) ? MILESTONE_DEDUPE_MS : DEDUPE_MS;
  const prev = DEDUPE.get(key) ?? 0;
  if (now - prev < windowMs) return true;
  DEDUPE.set(key, now);
  return false;
}

export function track(
  event: string,
  props?: TrackProps,
  opts?: { ga4?: boolean }
) {
  if (typeof window === "undefined") return;
  const key = `${event}:${JSON.stringify(props || {})}`;
  if (shouldDedupe(key, event)) return;
  trackFirstParty(event, props as Record<string, string | number | boolean> | undefined, {
    ga4: false,
  });
  if (opts?.ga4 === false) return;
  if (GA4_BLOCKED_EVENTS.has(event)) return;
  trackGa4Event(event, props);
}

export function isGaConfigured(): boolean {
  return Boolean(getGaMeasurementId());
}

export { getGaMeasurementId };
