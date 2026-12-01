/**
 * GA4 helpers — client-safe, no PII, fail-open.
 * First-party analytics remain in analytics.ts / trackClientEvent.
 */

export const GA_CONSENT_COOKIE = "sf_analytics_consent";
export const GA_DEBUG_FLAG = "sf_ga_debug";

/** Query params stripped from page_location / page_path before GA. */
const SENSITIVE_QUERY =
  /^(token|auth|session|session_id|sid|email|magic|callbackurl|callback_url|stripe|checkout_session|checkout_session_id|payment_intent|reset|invite|password|secret|key)$/i;

/** Marketing params preserved for attribution. */
const ATTR_QUERY = new Set([
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
  "ref",
  "from",
  "migration_provider",
  "business_type",
  "source_page",
  "plan",
  "interval",
  "promo",
  "code", // only kept when value looks like a marketing promo (see sanitize)
]);

const GA4_BLOCKED_PROP =
  /email|phone|subject|body|address|token|secret|password|note|message|content|html|sms|customer|recipient|stripe.?customer|payment.?method/i;

/** Internal first-party event → GA4 event name (recommended where applicable). */
const GA_EVENT_MAP: Record<string, string> = {
  try_page_view: "try_signup_tool_view",
  demo_signup_success: "try_signup_tool_demo_completed",
  signup_complete: "sign_up",
  signup_completed: "sign_up",
  account_created: "sign_up",
  login: "login",
  pricing_view: "pricing_view",
  plan_cta_clicked: "pricing_plan_selected",
  pricing_plan_selected: "pricing_plan_selected",
  promo_view: "promo_view",
  video_play: "video_play",
  sender_verified: "sender_verified",
  contacts_added: "contacts_added",
  contact_imported: "csv_import_completed",
  signup_tool_published: "signup_tool_published",
  test_sent: "test_sent",
  test_send_completed: "test_sent",
  first_campaign_sent: "first_campaign_sent",
  checkout_started: "begin_checkout",
  begin_checkout: "begin_checkout",
  checkout_completed: "purchase",
  subscription_started: "purchase",
  purchase: "purchase",
  autopilot_page_view: "scribe_view",
  scribe_view: "scribe_view",
  autopilot_draft_created: "scribe_draft_created",
  scribe_draft_created: "scribe_draft_created",
  scribe_send_now_selected: "scribe_send_now_selected",
  scribe_schedule_selected: "scribe_schedule_selected",
  migration_started: "migration_started",
  migration_provider_selected: "migration_provider_selected",
  csv_import_completed: "csv_import_completed",
};

export function getGaMeasurementId(): string | undefined {
  const id = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim();
  return id && /^G-[A-Z0-9]+$/i.test(id) ? id : undefined;
}

export function isGaDebugEnabled(): boolean {
  if (process.env.NEXT_PUBLIC_GA_DEBUG === "true") return true;
  if (typeof window === "undefined") return false;
  try {
    if (window.localStorage.getItem(GA_DEBUG_FLAG) === "1") return true;
    if (new URLSearchParams(window.location.search).get("sf_ga_debug") === "1") {
      window.localStorage.setItem(GA_DEBUG_FLAG, "1");
      return true;
    }
  } catch {
    /* ignore */
  }
  return false;
}

/** Host / automation gates — never load GA on localhost, CI, or webdriver unless debug. */
export function isGaRuntimeAllowed(): boolean {
  if (!getGaMeasurementId()) return false;
  if (typeof window === "undefined") return false;
  try {
    if ((navigator as Navigator & { webdriver?: boolean }).webdriver) return false;
    const host = window.location.hostname.toLowerCase();
    if (host === "localhost" || host === "127.0.0.1" || host.endsWith(".local")) {
      return isGaDebugEnabled();
    }
    if (host !== "sendfable.com" && host !== "www.sendfable.com") {
      return isGaDebugEnabled();
    }
    return true;
  } catch {
    return false;
  }
}

export function readAnalyticsConsent(): "granted" | "denied" | null {
  if (typeof document === "undefined") return null;
  try {
    const match = document.cookie.match(new RegExp(`(?:^|; )${GA_CONSENT_COOKIE}=([^;]*)`));
    const v = match?.[1];
    if (v === "1" || v === "granted") return "granted";
    if (v === "0" || v === "denied") return "denied";
  } catch {
    /* ignore */
  }
  return null;
}

export function writeAnalyticsConsent(value: "granted" | "denied") {
  if (typeof document === "undefined") return;
  const maxAge = 60 * 60 * 24 * 395; // ~13 months
  const secure = typeof window !== "undefined" && window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${GA_CONSENT_COOKIE}=${value === "granted" ? "1" : "0"}; Path=/; Max-Age=${maxAge}; SameSite=Lax${secure}`;
}

export function mapToGaEvent(internalEvent: string): string {
  return GA_EVENT_MAP[internalEvent] || internalEvent;
}

export function scrubGaProps(
  props?: Record<string, string | number | boolean | undefined>
): Record<string, string | number | boolean> {
  const clean: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined) continue;
    if (GA4_BLOCKED_PROP.test(k)) continue;
    if (typeof v === "string") {
      if (v.includes("@") || v.length > 80) continue;
      if (/^cs_|^pi_|^sub_|^cus_|^tok_/i.test(v)) continue;
    }
    clean[k] = v;
  }
  return clean;
}

function looksLikePromoCode(value: string): boolean {
  // Short alphanumeric marketing codes (e.g. TEXT20) — not JWTs or long secrets.
  return /^[A-Z0-9_-]{2,24}$/i.test(value) && !/[./]/.test(value);
}

/** Sanitize current URL for GA page_location / page_path. */
export function sanitizePageForGa(href?: string): { page_path: string; page_location: string } {
  try {
    const url = new URL(href || (typeof window !== "undefined" ? window.location.href : "https://sendfable.com/"));
    const kept = new URLSearchParams();
    url.searchParams.forEach((value, key) => {
      if (SENSITIVE_QUERY.test(key)) return;
      const lower = key.toLowerCase();
      if (ATTR_QUERY.has(lower)) {
        if (lower === "code" && !looksLikePromoCode(value)) return;
        kept.set(key, value.slice(0, 64));
        return;
      }
      // Drop unknown params by default (safer than allowing tokens through).
    });
    const qs = kept.toString();
    const page_path = url.pathname + (qs ? `?${qs}` : "");
    return {
      page_path,
      page_location: `${url.origin}${page_path}`,
    };
  } catch {
    return { page_path: "/", page_location: "https://sendfable.com/" };
  }
}

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    __SF_GA_READY__?: boolean;
  }
}

export function trackGa4Event(
  internalEvent: string,
  props?: Record<string, string | number | boolean | undefined>
) {
  if (typeof window === "undefined") return;
  if (!isGaRuntimeAllowed()) return;
  if (readAnalyticsConsent() !== "granted") return;
  if (!window.__SF_GA_READY__ || typeof window.gtag !== "function") return;
  const name = mapToGaEvent(internalEvent);
  const clean = scrubGaProps(props);
  try {
    if (isGaDebugEnabled()) {
      clean.debug_mode = true;
    }
    window.gtag("event", name, clean);
  } catch {
    /* fail open */
  }
}

let lastGaPageKey = "";
let lastGaPageAt = 0;

/**
 * gtag often binds Measurement Protocol `dl` to document.location even when
 * page_location is passed. Briefly expose the sanitized path via history so
 * the collect hit cannot pick up tokens/emails from the real query string.
 */
function withSanitizedHistory(page_path: string, run: () => void) {
  const restorePath = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  let swapped = false;
  try {
    if (restorePath !== page_path) {
      window.history.replaceState(window.history.state, "", page_path);
      swapped = true;
    }
    run();
  } finally {
    if (swapped) {
      // Restore on next macrotask so the gtag transport can read the sanitized URL.
      window.setTimeout(() => {
        try {
          window.history.replaceState(window.history.state, "", restorePath);
        } catch {
          /* ignore */
        }
      }, 0);
    }
  }
}

export function trackGa4PageView() {
  if (typeof window === "undefined") return;
  if (!isGaRuntimeAllowed()) return;
  if (readAnalyticsConsent() !== "granted") return;
  if (!window.__SF_GA_READY__ || typeof window.gtag !== "function") return;
  if (!getGaMeasurementId()) return;
  const { page_path, page_location } = sanitizePageForGa();
  const page_title = document.title.slice(0, 120);
  const key = `${page_path}|${page_title}`;
  const now = Date.now();
  // Ignore StrictMode/remount double-fires for the same route within a short window.
  if (key === lastGaPageKey && now - lastGaPageAt < 800) return;
  lastGaPageKey = key;
  lastGaPageAt = now;
  try {
    withSanitizedHistory(page_path, () => {
      window.gtag!("set", { page_location, page_path, page_title });
      const payload: Record<string, string | boolean> = {
        page_path,
        page_location,
        page_title,
      };
      if (isGaDebugEnabled()) payload.debug_mode = true;
      window.gtag!("event", "page_view", payload);
    });
  } catch {
    /* fail open */
  }
}
