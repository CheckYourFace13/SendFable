/**
 * First-party product analytics — privacy-conscious funnel events.
 *
 * Rules:
 * - Event names + numeric/boolean/string props only (scrubbed)
 * - Never send emails, phones, subjects, bodies, mailing addresses,
 *   sender identities, Stripe IDs, tokens, or full IP addresses
 * - Disabled unless ANALYTICS_ENABLED=true
 * - Failures fail open (never throw into product flows)
 */

export const ANALYTICS_EVENTS = [
  // Public
  "homepage_view",
  "pricing_view",
  "comparison_view",
  "comparison_cta_click",
  "mailchimp_calculator_use",
  "competitor_page_view",
  "pricing_comparison_use",
  "competitor_cta_click",
  "competitor_signup",
  "competitor_first_send",
  "competitor_paid",
  "guide_view",
  "industry_page_view",
  "template_page_view",
  "signup_cta_click",
  "signup_start",
  "signup_complete",
  "try_page_view",
  "demo_signup_submitted",
  "demo_signup_success",
  "customization_changed",
  "platform_selected",
  "make_live_clicked",
  "real_signup_tool_created",
  "code_copied",
  "login_clicked",
  "login",
  "plan_cta_clicked",
  "begin_checkout",
  "purchase",
  // Activation
  "workspace_created",
  "onboarding_started",
  "onboarding_step_completed",
  "onboarding_skipped",
  "onboarding_completed",
  "mailing_address_added",
  "sender_setup_started",
  "sender_verified",
  "contact_created",
  "contact_imported",
  "signup_form_created",
  "signup_tool_published",
  "template_selected",
  "campaign_created",
  "campaign_editor_opened",
  "campaign_previewed",
  "test_send_completed",
  "test_sent",
  "first_campaign_scheduled",
  "first_campaign_sent",
  "second_campaign_sent",
  "account_created",
  "contacts_added",
  // Monetization
  "usage_80_percent",
  "usage_90_percent",
  "free_limit_reached",
  "limit_hit",
  "upgrade_prompt_viewed",
  "upgrade_prompt_clicked",
  "pricing_from_app_viewed",
  "checkout_started",
  "checkout_completed",
  "promo_applied",
  "promo_view",
  "promo_apply",
  "promo_checkout",
  "promo_paid",
  "mailchimp_page_view",
  "mailchimp_cta_click",
  "pricing_comparison_view",
  "subscription_started",
  "plan_upgraded",
  "plan_downgraded",
  "subscription_cancelled",
  "referral_attributed",
  "referral_badge_click",
  "free_footer_impression",
  "free_footer_click",
  "free_footer_signup",
  "free_footer_verified_signup",
  "free_footer_paid",
  "feedback_submitted",
  // Marketing Autopilot
  "autopilot_page_view",
  "autopilot_setup_start",
  "autopilot_enabled",
  "autopilot_page_checked",
  "autopilot_change_detected",
  "autopilot_draft_created",
  "autopilot_approval_email_sent",
  "autopilot_approved",
  "autopilot_rejected",
  "autopilot_edit_clicked",
  "autopilot_campaign_sent",
  "autopilot_campaign_result",
  "autopilot_signup",
  "autopilot_paid",
  // Migration / GA-aligned aliases (normalize via LEGACY_MAP when needed)
  "migration_started",
  "migration_provider_selected",
  "video_play",
  "pricing_plan_selected",
  "scribe_view",
  "scribe_draft_created",
  "scribe_send_now_selected",
  "scribe_schedule_selected",
  // Owner lifecycle (no PII props — stage + template only)
  "lifecycle_email_queued",
  "lifecycle_email_sent",
  "lifecycle_email_opened",
  "lifecycle_email_clicked",
  "lifecycle_goal_completed",
  // Free tools + public SMS page (safe props only, e.g. tool_name)
  "sms_view",
  "tool_used",
] as const;

export type AnalyticsEvent = (typeof ANALYTICS_EVENTS)[number];

const LEGACY_MAP: Record<string, AnalyticsEvent> = {
  pricing_viewed: "pricing_view",
  signup_started: "signup_start",
  signup_completed: "signup_complete",
  auth_completed: "signup_complete",
  csv_import_completed: "contact_imported",
  test_email_sent: "test_send_completed",
  subscription_activated: "checkout_completed",
  subscription_canceled: "subscription_cancelled",
};

export type AnalyticsProps = Record<string, number | boolean | string | undefined>;

export type AnalyticsContext = {
  path?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;
  utmTerm?: string;
  sessionId?: string;
  firstTouch?: string;
  lastTouch?: string;
  referrerDomain?: string;
  deviceCategory?: "mobile" | "tablet" | "desktop" | "unknown";
  qaTraffic?: boolean;
  /** navigator.webdriver from the client beacon (boolean only). */
  webdriver?: boolean;
  /** Server-set internal/team cookie marker. */
  internalTraffic?: boolean;
  /** Persisted classification for store-but-exclude funnels. */
  automated?: boolean;
};

export function analyticsEnabled(): boolean {
  return process.env.ANALYTICS_ENABLED === "true";
}

export function analyticsRetentionDays(): number {
  const raw = Number(process.env.ANALYTICS_RETENTION_DAYS || "90");
  if (!Number.isFinite(raw) || raw < 7) return 90;
  return Math.min(Math.floor(raw), 730);
}

export function normalizeEventName(event: string): AnalyticsEvent | null {
  if ((ANALYTICS_EVENTS as readonly string[]).includes(event)) {
    return event as AnalyticsEvent;
  }
  return LEGACY_MAP[event] ?? null;
}

export function scrubProps(props?: AnalyticsProps): Record<string, number | boolean | string> {
  if (!props) return {};
  const out: Record<string, number | boolean | string> = {};
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined) continue;
    if (/email|phone|subject|body|address|token|secret|stripe|password|ip\b/i.test(k)) continue;
    if (typeof v === "string" && v.length > 120) continue;
    if (typeof v === "string" && v.includes("@")) continue;
    out[k] = v;
  }
  return out;
}

const BOT_UA =
  /bot|crawler|spider|slurp|bingpreview|facebookexternalhit|embedly|quora|pinterest|redditbot|applebot|semrush|ahrefs|mj12|dotbot|petalbot|bytespider|gptbot|claudebot|curl|wget|python-requests|httpclient|headless|headlesschrome|playwright|puppeteer|lighthouse|chrome-lighthouse|phantomjs/i;

export function isBotUserAgent(ua: string | null | undefined): boolean {
  if (!ua || ua.trim().length < 3) return true;
  return BOT_UA.test(ua);
}

/** Strong automation / team markers — store events, exclude from customer funnel. */
export function isAutomatedTraffic(opts: {
  ua?: string | null;
  webdriver?: boolean;
  internal?: boolean;
  qaTraffic?: boolean;
}): boolean {
  if (opts.webdriver === true) return true;
  if (opts.internal === true) return true;
  if (opts.qaTraffic === true) return true;
  if (isBotUserAgent(opts.ua)) return true;
  return false;
}

export function isExcludedFromCustomerMetrics(props: Record<string, unknown> | null | undefined): boolean {
  if (!props) return false;
  return props.qa === true || props.automated === true || props.internal === true;
}

export function deviceCategoryFromUa(ua: string | null | undefined): AnalyticsContext["deviceCategory"] {
  if (!ua) return "unknown";
  if (/ipad|tablet/i.test(ua)) return "tablet";
  if (/mobi|iphone|android(?!.*tablet)/i.test(ua)) return "mobile";
  return "desktop";
}

export function referrerDomainFrom(referer: string | null | undefined): string | undefined {
  if (!referer) return undefined;
  try {
    const host = new URL(referer).hostname.toLowerCase();
    if (!host || host.endsWith("sendfable.com")) return undefined;
    return host.slice(0, 120);
  } catch {
    return undefined;
  }
}

type DeliverFn = (
  event: AnalyticsEvent,
  props: Record<string, number | boolean | string>,
  ctx: AnalyticsContext
) => void | Promise<void>;

let deliverImpl: DeliverFn | null = null;

export function registerAnalyticsDeliver(fn: DeliverFn) {
  deliverImpl = fn;
}

export function trackEvent(
  event: string,
  props?: AnalyticsProps,
  ctx: AnalyticsContext = {}
): void {
  try {
    if (!analyticsEnabled()) return;
    const name = normalizeEventName(event);
    if (!name) return;
    const clean = scrubProps(props);
    if (ctx.qaTraffic) clean.qa = true;
    if (ctx.internalTraffic) clean.internal = true;
    if (ctx.webdriver === true) clean.webdriver = true;
    if (ctx.automated) clean.automated = true;
    if (ctx.referrerDomain) clean.referrerDomain = ctx.referrerDomain.slice(0, 120);
    if (ctx.deviceCategory) clean.deviceCategory = ctx.deviceCategory;
    if (deliverImpl) {
      void Promise.resolve(deliverImpl(name, clean, ctx)).catch(() => undefined);
    }
  } catch {
    /* fail open */
  }
}

export const FUNNEL_STAGES: { id: string; events: AnalyticsEvent[] }[] = [
  { id: "organic_landing", events: ["homepage_view", "pricing_view", "comparison_view", "guide_view", "industry_page_view", "template_page_view", "referral_badge_click"] },
  { id: "try_signup", events: ["try_page_view", "demo_signup_success", "make_live_clicked", "real_signup_tool_created"] },
  { id: "signup", events: ["signup_start", "signup_complete", "account_created"] },
  { id: "workspace", events: ["workspace_created", "onboarding_completed"] },
  { id: "sender_verified", events: ["sender_verified"] },
  { id: "contacts_added", events: ["contact_created", "contact_imported", "contacts_added"] },
  { id: "signup_tool_published", events: ["signup_form_created", "signup_tool_published", "real_signup_tool_created"] },
  { id: "test_sent", events: ["test_send_completed", "test_sent"] },
  { id: "campaign_created", events: ["campaign_created"] },
  { id: "first_campaign_sent", events: ["first_campaign_sent"] },
  { id: "second_campaign_sent", events: ["second_campaign_sent"] },
  { id: "upgrade_intent", events: ["upgrade_prompt_viewed", "upgrade_prompt_clicked", "pricing_from_app_viewed"] },
  { id: "checkout", events: ["checkout_started"] },
  { id: "paid_conversion", events: ["checkout_completed", "plan_upgraded", "subscription_started"] },
];
