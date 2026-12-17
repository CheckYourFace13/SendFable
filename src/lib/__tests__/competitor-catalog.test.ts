import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  COMPETITORS,
  listPublicCompetitors,
  competitorFreshnessReport,
  COMPARISON_DISCLAIMER,
  isPricingStale,
} from "@/data/competitors";
import { SENDFABLE_FACTS } from "@/data/sendfable-facts";
import { PLANS } from "@/lib/plans";
import { competitorPricing } from "@/data/competitor-pricing";
import { publicMigrationPath } from "@/data/competitors/pricing-matrix";

describe("competitor catalog (SF-002)", () => {
  it("requires lastChecked and sources on every public competitor", () => {
    for (const c of listPublicCompetitors()) {
      assert.ok(c.pricingLastChecked.match(/^\d{4}-\d{2}-\d{2}$/));
      assert.ok(c.featuresLastChecked.match(/^\d{4}-\d{2}-\d{2}$/));
      assert.ok(c.sources.length >= 1);
      assert.ok(c.tiers.length >= 1);
      assert.ok(c.shortAnswer.length > 40);
      assert.ok(c.whoSendfableIsFor.length > 20);
      assert.ok(c.whoCompetitorIsFor.length > 20);
    }
  });

  it("includes required competitor set as public comparisons", () => {
    const required = [
      "mailchimp",
      "mailerlite",
      "brevo",
      "omnisend",
      "getresponse",
      "moosend",
      "activecampaign",
      "emailoctopus",
      "engagebay",
      "zoho-campaigns",
      "hubspot",
      "mailjet",
      "kit",
      "beehiiv",
      "benchmark-email",
      "aweber",
      "constant-contact",
      "klaviyo",
      "sender",
      "flodesk",
      "campaign-monitor",
    ];
    for (const slug of required) {
      assert.ok(COMPETITORS[slug], `missing ${slug}`);
      assert.equal(COMPETITORS[slug]!.publicComparisonEnabled, true);
    }
  });

  it("mailchimp free plan reflects official 250-contact cap", () => {
    const free = COMPETITORS.mailchimp!.tiers.find((t) => t.name === "Free");
    assert.ok(free);
    assert.equal(free!.contacts, 250);
    assert.equal(free!.monthlyPrice, 0);
  });

  it("mailerlite free plan reflects official 250 active / 2,500 emails caps", () => {
    const free = COMPETITORS.mailerlite!.tiers.find((t) => t.name === "Free");
    assert.ok(free);
    assert.equal(free!.contacts, 250);
    assert.equal(free!.monthlyPrice, 0);
    assert.match(String(free!.notes), /2,?500/);
    assert.match(COMPETITORS.mailerlite!.freePlanSummary, /250/);
    assert.match(COMPETITORS.mailerlite!.freePlanSummary, /2,?500/);
    assert.equal(COMPETITORS.mailerlite!.pricingLastChecked, "2026-11-21");
  });

  it("sends compare migration links only to real guides", () => {
    const hubOnly = [
      "beehiiv",
      "benchmark-email",
      "emailoctopus",
      "engagebay",
      "flodesk",
      "hubspot",
      "mailjet",
      "moosend",
      "zoho-campaigns",
    ];
    for (const slug of hubOnly) {
      assert.equal(publicMigrationPath(slug), "/migrate");
    }
    assert.equal(publicMigrationPath("kit"), "/migrate/kit");
    for (const slug of [
      "mailchimp",
      "constant-contact",
      "brevo",
      "mailerlite",
      "klaviyo",
      "activecampaign",
      "omnisend",
      "getresponse",
      "aweber",
      "campaign-monitor",
      "sender",
    ]) {
      assert.equal(publicMigrationPath(slug), `/migrate/${slug}`);
    }
  });

  it("surfaces comparison disclaimer language", () => {
    assert.match(COMPARISON_DISCLAIMER, /change/i);
    assert.match(COMPARISON_DISCLAIMER, /approximate|verify/i);
  });

  it("freshness report covers public competitors", () => {
    const report = competitorFreshnessReport();
    assert.equal(report.length, listPublicCompetitors().length);
  });

  it("compatibility shim still resolves mailchimp pricing", () => {
    const p = competitorPricing("mailchimp");
    assert.equal(p.name, "Mailchimp");
    assert.ok(p.lastChecked);
  });

  it("does not mark freshly checked pricing stale", () => {
    const mc = COMPETITORS.mailchimp!;
    assert.equal(isPricingStale(mc, new Date(`${mc.pricingLastChecked}T12:00:00Z`)), false);
  });
});

describe("sendfable facts (SF-004)", () => {
  it("keeps plan facts aligned with plans.ts", () => {
    assert.equal(SENDFABLE_FACTS.plans.find((p) => p.key === "STARTER")?.monthlyPrice, PLANS.STARTER.monthlyPrice);
    assert.equal(SENDFABLE_FACTS.plans.find((p) => p.key === "GROWTH")?.monthlyPrice, PLANS.GROWTH.monthlyPrice);
    assert.equal(SENDFABLE_FACTS.plans.find((p) => p.key === "PRO")?.monthlyPrice, PLANS.PRO.monthlyPrice);
    assert.equal(SENDFABLE_FACTS.plans.find((p) => p.key === "PRO_PLUS")?.monthlyPrice, PLANS.PRO_PLUS.monthlyPrice);
  });

  it("reflects SMS public flag for AEO facts", () => {
    // Default test env leaves SENDFABLE_SMS_PUBLIC_ENABLED unset/false.
    assert.equal(SENDFABLE_FACTS.smsStatus.publiclyAvailable, false);
    assert.match(SENDFABLE_FACTS.smsStatus.publicAnswer, /not publicly available/i);
  });

  it("includes core AEO FAQs", () => {
    const qs = SENDFABLE_FACTS.faqs.map((f) => f.q.toLowerCase());
    assert.ok(qs.some((q) => q.includes("what is sendfable")));
    assert.ok(qs.some((q) => q.includes("amazon ses") || q.includes("ses")));
    assert.ok(qs.some((q) => q.includes("sms")));
  });
});

function missing(slug: string) {
  return `missing competitor ${slug}`;
}
