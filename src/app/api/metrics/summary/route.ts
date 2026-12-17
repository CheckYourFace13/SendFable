import { NextResponse } from "next/server";
import { loadOwnerMetrics } from "@/lib/metrics-read";
import { metricsAuthorized, metricsSecretConfigured } from "@/lib/metrics-summary";

export const dynamic = "force-dynamic";

/**
 * Read-only counts for the site owner. No emails, names, ids, or message content.
 * Requires METRICS_READ_SECRET (at least 24 characters) as Authorization: Bearer.
 * Returns 404 until that env var is set on the server. The value is never committed.
 */
export async function GET(req: Request) {
  const secret = process.env.METRICS_READ_SECRET;
  if (!metricsSecretConfigured(secret)) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }
  if (!metricsAuthorized(req.headers.get("authorization"), secret)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const url = new URL(req.url);
  const requested = Number(url.searchParams.get("days") || "28");
  const { days, since, until, summary } = await loadOwnerMetrics(requested);

  return NextResponse.json({
    window: { from: since.toISOString(), to: until.toISOString(), days },
    definitions: {
      visits:
        "Human marketing page views. Bots, webdriver, internal, and qa markers are left out. Source is the utm_source, otherwise the referrer domain, otherwise direct.",
      signups: "User accounts created that day, excluding the platform operator role. No emails.",
      activatedWorkspaces:
        "Non-internal workspaces whose first campaign with a sentAt falls on that day.",
      paidConversions:
        "Human checkout_completed or subscription_started events, one per session per day. This can miss a payment that never emitted an event.",
      currentPaidAccounts:
        "Accounts on a paid plan with a Stripe subscription id, right now. Not a daily series.",
    },
    daily: summary.daily,
    totals: summary.totals,
  });
}
