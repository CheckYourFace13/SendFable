import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { PLANS } from "@/lib/plans";
import {
  LIST_SIZE_COUNTS,
  LIST_SIZE_VENDORS,
  listSizeLabel,
} from "@/data/competitors/list-size-snapshot";
import { COMPARE_TITLE_BY_SLUG, COMPARE_HUB_TITLE, PRICING_TITLE_LEAD } from "@/data/page-one-titles";
import { assessSubjectLine } from "@/lib/tools/subject-line";
import { planSendTimes } from "@/lib/tools/send-time";
import {
  buildMetricsSummary,
  metricsAuthorized,
  metricsSecretConfigured,
  visitSource,
} from "@/lib/metrics-summary";

describe("SR-E37D6F list-size table", () => {
  it("uses 500, 2,500, and 10,000 as the row labels", () => {
    assert.deepEqual(LIST_SIZE_COUNTS.map(listSizeLabel), ["500", "2,500", "10,000"]);
  });

  it("keeps SendFable prices on the published plans", () => {
    assert.equal(PLANS.FREE.contactCap, 500);
    assert.equal(PLANS.FREE.monthlyPrice, 0);
    assert.equal(PLANS.STARTER.contactCap, 2_500);
    assert.equal(PLANS.STARTER.monthlyPrice, 12);
    assert.equal(PLANS.GROWTH.contactCap, 10_000);
    assert.equal(PLANS.GROWTH.monthlyPrice, 29);
  });

  it("links every competitor cell to a public pricing page and refuses invented 2,500 Mailchimp and Brevo totals", () => {
    for (const vendor of LIST_SIZE_VENDORS) {
      assert.match(vendor.pricingUrl, /^https:\/\//);
      for (const count of LIST_SIZE_COUNTS) {
        const quote = vendor.quotes[count];
        assert.ok(quote.text.length > 0);
        assert.ok(quote.note.length > 20);
      }
    }
    assert.match(LIST_SIZE_VENDORS.find((v) => v.id === "mailchimp")!.quotes[2_500].text, /No single/);
    assert.match(LIST_SIZE_VENDORS.find((v) => v.id === "brevo")!.quotes[2_500].text, /No single/);
    assert.equal(LIST_SIZE_VENDORS.find((v) => v.id === "mailerlite")!.quotes[2_500].text, "Comfort $33/mo");
    assert.equal(LIST_SIZE_VENDORS.find((v) => v.id === "emailoctopus")!.quotes[10_000].text, "Pro $44.50/mo");
  });
});

describe("SR-E37D6F page-one titles", () => {
  it("does not reuse the titles Google already showed", () => {
    assert.notEqual(`${COMPARE_HUB_TITLE} · SendFable`, "Compare email marketing tools · SendFable");
    assert.notEqual(COMPARE_TITLE_BY_SLUG.mailchimp.title, "SendFable vs Mailchimp (2026)");
    assert.notEqual(COMPARE_TITLE_BY_SLUG.brevo.title, "SendFable vs Brevo (2026)");
    assert.notEqual(COMPARE_TITLE_BY_SLUG.emailoctopus.title, "SendFable vs EmailOctopus (2026)");
    assert.notEqual(
      COMPARE_TITLE_BY_SLUG["mailchimp-vs-brevo"].title,
      "Mailchimp vs Brevo vs SendFable (2026)"
    );
    assert.notEqual(`${PRICING_TITLE_LEAD} · SendFable`, "Pricing: Free to Pro Plus · SendFable");
  });
});

describe("SR-E37D6F tool examples match the code", () => {
  it("scores the two subject lines used on the tool page", () => {
    const clear = assessSubjectLine("Friday specials at the taproom");
    assert.equal(clear.score, 100);
    assert.equal(clear.rating, "Clear");
    const rewrite = assessSubjectLine("Newsletter");
    assert.equal(rewrite.score, 50);
    assert.equal(rewrite.rating, "Needs a rewrite");
  });

  it("returns the restaurant windows described on the planner page", () => {
    const plan = planSendTimes({
      audience: "consumer",
      week: "weekday",
      timezone: "America/Chicago",
      industry: "restaurant",
    });
    assert.equal(plan.windows[0].when, "Thursday–Saturday, 3:00–5:00pm");
    assert.equal(plan.windows[1].when, "Tuesday–Wednesday, 10:30–11:30am");
  });
});

describe("SR-E37D6F metrics summary", () => {
  const secret = "metrics-read-secret-at-least-24";

  it("stays closed until a long server secret is set, and ignores query tokens", () => {
    assert.equal(metricsSecretConfigured(""), false);
    assert.equal(metricsSecretConfigured("short-secret"), false);
    assert.equal(metricsAuthorized(`Bearer ${secret}`, secret), true);
    assert.equal(metricsAuthorized("Bearer wrong-secret-but-long-enough", secret), false);
    assert.equal(metricsAuthorized(null, secret), false);
  });

  it("counts human visits by source and drops bots, with no personal fields", () => {
    const since = new Date("2026-12-01T00:00:00.000Z");
    const until = new Date("2026-12-02T12:00:00.000Z");
    const summary = buildMetricsSummary({
      since,
      until,
      visits: [
        { createdAt: new Date("2026-12-01T15:00:00.000Z"), utmSource: "google", props: {} },
        {
          createdAt: new Date("2026-12-01T16:00:00.000Z"),
          utmSource: null,
          props: { referrerDomain: "news.ycombinator.com" },
        },
        { createdAt: new Date("2026-12-01T17:00:00.000Z"), props: { automated: true } },
        { createdAt: new Date("2026-12-02T11:00:00.000Z"), props: {} },
      ],
      signups: [{ createdAt: new Date("2026-12-02T01:00:00.000Z") }],
      firstSends: [
        { workspaceId: "ws_1", sentAt: new Date("2026-11-01T00:00:00.000Z") },
        { workspaceId: "ws_1", sentAt: new Date("2026-12-02T00:00:00.000Z") },
        { workspaceId: "ws_2", sentAt: new Date("2026-12-02T08:00:00.000Z") },
      ],
      paidEvents: [
        { createdAt: new Date("2026-12-02T09:00:00.000Z"), sessionId: "s1", props: {} },
        { createdAt: new Date("2026-12-02T09:05:00.000Z"), sessionId: "s1", props: {} },
        { createdAt: new Date("2026-12-02T10:00:00.000Z"), sessionId: "s2", props: { qa: true } },
      ],
      currentPaidAccounts: 4,
    });

    assert.equal(visitSource("Google", null), "google");
    assert.equal(summary.totals.visits, 3);
    assert.equal(summary.totals.signups, 1);
    assert.equal(summary.totals.activatedWorkspaces, 1);
    assert.equal(summary.totals.paidConversions, 1);
    assert.equal(summary.totals.currentPaidAccounts, 4);
    const day1 = summary.daily.find((d) => d.date === "2026-12-01");
    assert.equal(day1?.visitsBySource.google, 1);
    assert.equal(day1?.visitsBySource["news.ycombinator.com"], 1);
    assert.equal(JSON.stringify(summary).includes("@"), false);
  });
});
