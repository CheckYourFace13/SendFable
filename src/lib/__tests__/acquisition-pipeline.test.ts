import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  ACQUISITION_FLAG_DEFAULTS,
  acquisitionDailyNewLimit,
  acquisitionDailyTotalLimit,
  acquisitionFlag,
  acquisitionMinScore,
} from "@/lib/acquisition/flags";
import { scoreProspect, SCORE_WEIGHTS } from "@/lib/acquisition/scoring";
import {
  isValidEmailSyntax,
  normalizeDomain,
  normalizeWebsite,
  isLikelyPersonalConsumerEmail,
} from "@/lib/acquisition/normalize";
import {
  buildInitialEmail,
  claimFromEvidence,
  openerLooksFabricated,
} from "@/lib/acquisition/personalize";
import { bodyHasUnsubscribe } from "@/lib/acquisition/quality-gate";
import {
  defaultProspectTimeZone,
  isWithinSendWindow,
  FOLLOW_UP_1_DAYS,
  FOLLOW_UP_2_DAYS,
} from "@/lib/acquisition/schedule";
import { analyzeHtml } from "@/lib/acquisition/discovery/enrich";
import { ACQUISITION_SEED_CATALOG } from "@/lib/acquisition/discovery/seed-catalog";
import { PLANS } from "@/lib/plans";
import { normalizeBusinessKey } from "@/lib/acquisition/normalize";

describe("acquisition flags", () => {
  it("defaults all gates to false", () => {
    assert.equal(ACQUISITION_FLAG_DEFAULTS.SENDFABLE_ACQUISITION_ENABLED, false);
    assert.equal(ACQUISITION_FLAG_DEFAULTS.SENDFABLE_ACQUISITION_DISCOVERY_ENABLED, false);
    assert.equal(ACQUISITION_FLAG_DEFAULTS.SENDFABLE_ACQUISITION_SENDING_ENABLED, false);
    assert.equal(ACQUISITION_FLAG_DEFAULTS.SENDFABLE_ACQUISITION_AUTO_APPROVE, false);
    assert.equal(ACQUISITION_FLAG_DEFAULTS.SENDFABLE_ACQUISITION_AUTO_RAMP, false);
  });

  it("defaults min score to 70 and stage-1 caps when overrides unset", () => {
    const prevM = process.env.SENDFABLE_ACQUISITION_MIN_SCORE;
    const prevN = process.env.SENDFABLE_ACQUISITION_DAILY_NEW_LIMIT;
    const prevT = process.env.SENDFABLE_ACQUISITION_DAILY_TOTAL_LIMIT;
    const prevS = process.env.SENDFABLE_ACQUISITION_RAMP_STAGE;
    delete process.env.SENDFABLE_ACQUISITION_MIN_SCORE;
    delete process.env.SENDFABLE_ACQUISITION_DAILY_NEW_LIMIT;
    delete process.env.SENDFABLE_ACQUISITION_DAILY_TOTAL_LIMIT;
    delete process.env.SENDFABLE_ACQUISITION_RAMP_STAGE;
    assert.equal(acquisitionMinScore(), 70);
    assert.equal(acquisitionDailyNewLimit(1), 5);
    assert.equal(acquisitionDailyTotalLimit(1), 10);
    if (prevM !== undefined) process.env.SENDFABLE_ACQUISITION_MIN_SCORE = prevM;
    if (prevN !== undefined) process.env.SENDFABLE_ACQUISITION_DAILY_NEW_LIMIT = prevN;
    if (prevT !== undefined) process.env.SENDFABLE_ACQUISITION_DAILY_TOTAL_LIMIT = prevT;
    if (prevS !== undefined) process.env.SENDFABLE_ACQUISITION_RAMP_STAGE = prevS;
  });

  it("flag helper respects explicit false", () => {
    const prev = process.env.SENDFABLE_ACQUISITION_ENABLED;
    process.env.SENDFABLE_ACQUISITION_ENABLED = "false";
    assert.equal(acquisitionFlag("SENDFABLE_ACQUISITION_ENABLED"), false);
    if (prev === undefined) delete process.env.SENDFABLE_ACQUISITION_ENABLED;
    else process.env.SENDFABLE_ACQUISITION_ENABLED = prev;
  });
});

describe("acquisition normalize + dedupe keys", () => {
  it("normalizes domains", () => {
    assert.equal(normalizeDomain("https://WWW.Example.COM/path"), "example.com");
    assert.equal(normalizeWebsite("example.com"), "https://example.com");
  });

  it("validates email syntax", () => {
    assert.equal(isValidEmailSyntax("info@brew.example"), true);
    assert.equal(isValidEmailSyntax("not-an-email"), false);
    assert.equal(isValidEmailSyntax("a@b.c"), false);
    assert.equal(isValidEmailSyntax("ecom-swiper@11.css"), false);
    assert.equal(isValidEmailSyntax("foo@bar.png"), false);
  });

  it("detects consumer emails", () => {
    assert.equal(isLikelyPersonalConsumerEmail("owner@gmail.com"), true);
    assert.equal(isLikelyPersonalConsumerEmail("hello@localbrew.com"), false);
  });

  it("business keys collide for same name+domain", () => {
    assert.equal(
      normalizeBusinessKey("Half Acre!", "https://www.halfacrebeer.com"),
      normalizeBusinessKey("half acre", "halfacrebeer.com")
    );
  });
});

describe("acquisition scoring", () => {
  it("scores high-fit newsletter prospect above 65", () => {
    const s = scoreProspect({
      newsletterPresent: true,
      eventsPromotionsPresent: true,
      repeatCustomerBusiness: true,
      publicBusinessEmail: true,
      activeWebsite: true,
      clearLocalSmallBusiness: true,
    });
    assert.ok(s >= 65);
    assert.equal(
      s,
      SCORE_WEIGHTS.newsletterPresent +
        SCORE_WEIGHTS.eventsPromotionsPresent +
        SCORE_WEIGHTS.repeatCustomerBusiness +
        SCORE_WEIGHTS.publicBusinessEmail +
        SCORE_WEIGHTS.activeWebsite +
        SCORE_WEIGHTS.clearLocalSmallBusiness
    );
  });

  it("applies hard penalties", () => {
    const s = scoreProspect({
      newsletterPresent: true,
      unsubscribedOrComplaintOrCustomer: true,
    });
    assert.equal(s, 0);
  });
});

describe("acquisition personalization + compliance", () => {
  it("builds initial utility email by default with try landing and unsubscribe", () => {
    const built = buildInitialEmail(
      {
        businessName: "Test Brewery",
        category: "brewery",
        claim: "I saw you promote weekly events on your site.",
        evidence: "upcoming events calendar",
        sourceUrl: "https://test.example",
      },
      { unsubUrl: "https://sendfable.com/api/acquisition/unsubscribe?token=x" }
    );
    assert.match(built.subject, /Put a signup on your website/i);
    assert.match(built.bodyText, /Try it on your website/);
    assert.match(built.bodyText, /try\/signup-tool/);
    assert.match(built.bodyText, /Send now or schedule it/);
    assert.match(built.bodyText, /Unsubscribe:/);
    assert.ok(bodyHasUnsubscribe(built.bodyText));
    assert.ok(!openerLooksFabricated(built.opener));
  });

  it("still builds archived Autopilot v1a when explicitly requested", () => {
    const built = buildInitialEmail(
      {
        businessName: "Test Brewery",
        claim: "I saw you promote weekly events on your site.",
        evidence: "upcoming events calendar",
        sourceUrl: "https://test.example",
      },
      {
        unsubUrl: "https://sendfable.com/api/acquisition/unsubscribe?token=x",
        copyVersion: "v1a",
      }
    );
    assert.match(built.subject, /website write your marketing emails/i);
    assert.match(built.bodyText, new RegExp(String(PLANS.FREE.contactCap)));
    assert.match(built.bodyText, /unsubscribe|no thanks/i);
    assert.match(built.bodyText, /automated-email-marketing/);
    assert.match(built.bodyText, /I'm with SendFable/);
    assert.match(built.bodyText, /Nothing goes out unless you approve/i);
    assert.match(built.bodyText, /Email, Text, or Both/i);
    assert.match(built.bodyText, /\bCasey\b/);
    assert.doesNotMatch(built.bodyText, /I built SendFable/);
    assert.ok(bodyHasUnsubscribe(built.bodyText));
  });

  it("rejects fabricated openers", () => {
    assert.equal(openerLooksFabricated("I know you use Mailchimp today"), true);
    assert.equal(openerLooksFabricated("I saw you promote weekly events"), false);
  });

  it("requires evidence for claims", () => {
    const c = claimFromEvidence({ newsletterPresent: true, evidenceSnippet: "Join our newsletter" });
    assert.ok(c);
    assert.match(c!.claim, /newsletter/i);
  });

  it("returns null without solid evidence", () => {
    assert.equal(claimFromEvidence({ category: "unknown_widget" }), null);
  });

  it("allows truthful category openers for local SMBs without inventing tools", () => {
    const c = claimFromEvidence({ category: "restaurant" });
    assert.ok(c);
    assert.match(c!.claim, /came across your restaurant site/i);
    assert.ok(!/mailchimp|constant contact/i.test(c!.claim));
  });
});

describe("acquisition schedule", () => {
  it("maps state to timezone", () => {
    assert.equal(defaultProspectTimeZone("CA"), "America/Los_Angeles");
    assert.equal(defaultProspectTimeZone("NY"), "America/New_York");
    assert.equal(defaultProspectTimeZone("TX"), "America/Chicago");
  });

  it("blocks weekends in Chicago", () => {
    // 2026-08-23 was a Sunday
    const sun = new Date("2026-08-23T16:00:00Z");
    const r = isWithinSendWindow(sun, "America/Chicago");
    assert.equal(r.ok, false);
  });

  it("follow-up cadence constants", () => {
    assert.equal(FOLLOW_UP_1_DAYS, 4);
    assert.equal(FOLLOW_UP_2_DAYS, 10);
  });
});

describe("acquisition enrich analyzer", () => {
  it("extracts mailto and competitor + newsletter signals", () => {
    const html = `
      <html><body>
        <a href="mailto:hello@localbrew.test">Email us</a>
        <form action="https://localbrew.us7.list-manage.com/subscribe">Join our newsletter</form>
        <p>Upcoming events and weekly specials this Friday</p>
      </body></html>`;
    const a = analyzeHtml(html, "https://localbrew.test");
    assert.ok(a.emails.includes("hello@localbrew.test"));
    assert.equal(a.newsletterPresent, true);
    assert.equal(a.eventsPromotionsPresent, true);
    assert.equal(a.competitorPlatform, "Mailchimp");
    assert.equal(a.bestEmail, "hello@localbrew.test");
  });
});

describe("acquisition continuous discovery (OSM)", () => {
  it("parses Overpass elements and filters enterprises", async () => {
    const { parseOverpassElements, ENTERPRISE_DOMAIN_BLOCKLIST } = await import(
      "@/lib/acquisition/discovery/overpass"
    );
    const { marketsForDiscoveryRun } = await import("@/lib/acquisition/discovery/markets");
    const markets = marketsForDiscoveryRun(new Date("2026-09-03T12:00:00Z"), 3);
    assert.equal(markets.length, 3);
    assert.ok(markets[0]!.state.length === 2);

    const parsed = parseOverpassElements(
      [
        {
          type: "node",
          id: 10,
          tags: {
            name: "Neighborhood Salon",
            website: "https://neighborhoodsalon.example",
            shop: "hairdresser",
          },
        },
        {
          type: "node",
          id: 11,
          tags: { name: "REI", website: "https://www.rei.com", shop: "sports" },
        },
      ],
      { city: "Denver", state: "CO", lat: 39.7, lon: -104.9 }
    );
    assert.equal(parsed.length, 1);
    assert.equal(parsed[0]!.category, "salon");
    assert.equal(ENTERPRISE_DOMAIN_BLOCKLIST.has("rei.com"), true);
  });

  it("allows ramp after 10 healthy sends (not 30)", async () => {
    const { canRampGiven } = await import("@/lib/acquisition/ramp");
    assert.equal(
      canRampGiven({
        autoRamp: true,
        stage: 1,
        businessDaysInStage: 5,
        sent: 10,
        bounceRate: 0,
        complaintRate: 0,
        unsubRate: 0,
      }).eligible,
      true
    );
    assert.equal(
      canRampGiven({
        autoRamp: true,
        stage: 1,
        businessDaysInStage: 5,
        sent: 9,
        bounceRate: 0,
        complaintRate: 0,
        unsubRate: 0,
      }).eligible,
      false
    );
  });

  it("scales inventory targets by ramp stage", async () => {
    const { inventoryTargetForStage, INVENTORY_MIN_BY_STAGE } = await import(
      "@/lib/acquisition/discovery/inventory"
    );
    assert.equal(INVENTORY_MIN_BY_STAGE[1], 70);
    assert.equal(INVENTORY_MIN_BY_STAGE[2], 140);
    assert.equal(INVENTORY_MIN_BY_STAGE[3], 210);
    assert.equal(INVENTORY_MIN_BY_STAGE[4], 280);
    assert.equal(inventoryTargetForStage(1).preferredTarget, 220);
    assert.equal(inventoryTargetForStage(2).preferredTarget, 140);
  });

  it("raises discovery ceiling when inventory is below preferred target", async () => {
    const { discoveryCeilingForDeficit, DISCOVERY_DAILY_ATTEMPT_CEILING } = await import(
      "@/lib/acquisition/discovery/inventory"
    );
    assert.equal(discoveryCeilingForDeficit(100, 100), DISCOVERY_DAILY_ATTEMPT_CEILING);
    assert.equal(discoveryCeilingForDeficit(100, 29), 600);
    assert.equal(discoveryCeilingForDeficit(100, 56), 600);
    assert.equal(discoveryCeilingForDeficit(100, 0), 600);
  });

  it("keeps controlled copy variants small and distinct", async () => {
    const {
      buildInitialEmail,
      nextCopyVersion,
      DEFAULT_COPY_VERSION,
    } = await import("@/lib/acquisition/personalize");
    const a = buildInitialEmail(
      {
        businessName: "Test Cafe",
        claim: "I noticed you already have a newsletter signup on your site.",
        evidence: "newsletter form",
        sourceUrl: "https://test.example",
      },
      { unsubUrl: "https://sendfable.com/u", copyVersion: "v1a" }
    );
    const b = buildInitialEmail(
      {
        businessName: "Test Cafe",
        claim: "I noticed you already have a newsletter signup on your site.",
        evidence: "newsletter form",
        sourceUrl: "https://test.example",
      },
      { unsubUrl: "https://sendfable.com/u", copyVersion: "v1b" }
    );
    assert.notEqual(a.subject, b.subject);
    assert.match(a.subject, /website write your marketing emails/i);
    assert.match(b.subject, /marketing mostly wrote itself/i);
    assert.match(a.bodyText, /Nothing goes out unless you approve/i);
    assert.match(b.bodyText, /Website changes/);
    assert.match(a.bodyText, /\bCasey\b/);
    assert.doesNotMatch(a.bodyText, /I built SendFable/);
    assert.equal(DEFAULT_COPY_VERSION, "utility_signup");
    assert.equal(nextCopyVersion("v1a"), "v1b");
    const u = buildInitialEmail(
      {
        businessName: "Harbor Lights",
        claim: "I came across your band site.",
        evidence: "public website",
        sourceUrl: "https://harborlights.example",
        category: "band",
      },
      { unsubUrl: "https://sendfable.com/u", copyVersion: "utility_signup" }
    );
    assert.equal(u.subject, "Collect signups for your next event");
    assert.match(u.bodyText, /Put an event signup right on your website/);
    assert.match(u.bodyText, /Venues can have another/);
    assert.match(u.bodyText, /Send now or schedule it/);
    assert.match(u.bodyText, /Try it on your website/);
    assert.doesNotMatch(u.bodyText, /automatically emails your customers/i);
    assert.doesNotMatch(u.bodyText, /iScream Studio INC · SendFable/);
  });

  it("requires 25 delivered INITIAL before conversion cohort strategy changes", async () => {
    const { COHORT_SIZE, MIN_CLICKS_BEFORE_LANDING, diagnoseBottleneck, formatCohortReport } =
      await import("@/lib/acquisition/conversion-optimize");
    assert.equal(COHORT_SIZE, 25);
    assert.equal(MIN_CLICKS_BEFORE_LANDING, 8);
    const empty = {
      delivered: 5,
      clicked: 0,
      replied: 0,
      positiveReplied: 0,
      signedUp: 0,
      firstSend: 0,
      paid: 0,
      clickPct: 0,
      replyPct: 0,
      positiveReplyPct: 0,
      signupPct: 0,
      firstSendPct: 0,
      paidPct: 0,
    };
    assert.equal(diagnoseBottleneck(empty), "NONE");
    const cold = { ...empty, delivered: 25, clickPct: 0, replyPct: 0 };
    assert.equal(diagnoseBottleneck(cold), "A");
    const oneClick = {
      ...empty,
      delivered: 25,
      clicked: 1,
      clickPct: 4,
      replyPct: 0,
      signupPct: 0,
    };
    assert.equal(diagnoseBottleneck(oneClick), "EARLY");
    const earlyReport = formatCohortReport(oneClick, "EARLY", "hold: keep collecting");
    assert.match(earlyReport, /CLICKTHROUGH — NEEDS MORE DATA/);
    assert.doesNotMatch(earlyReport, /LANDING \/ SIGNUP/);
    const enoughClicks = {
      ...empty,
      delivered: 25,
      clicked: 8,
      clickPct: 32,
      replyPct: 0,
      signupPct: 0,
    };
    assert.equal(diagnoseBottleneck(enoughClicks), "B");
    const report = formatCohortReport(cold, "A", "copy_ab: test");
    assert.match(report, /DELIVERED: 25/);
    assert.match(report, /PRIMARY BOTTLENECK: A\. MESSAGE/);
    assert.match(report, /OWNER ACTION: NONE/);
  });

  it("stores reply text in owner alerts and treats ticket receipts as automatic", async () => {
    const { classifyReplyBody, extractReplyText, formatAcquisitionReplyAlert, looksLikeAutomaticReceipt } =
      await import("@/lib/acquisition/reply-imap");
    const raw =
      "Subject: Ticket Received\r\nContent-Transfer-Encoding: quoted-printable\r\n\r\n" +
      "Content-Type: text/plain; charset=UTF-8\r\n\r\n" +
      "Dear Casey, Thank you for reaching out to us. One of our support team members will be reviewing your request.\r\n";
    const text = extractReplyText(raw);
    assert.match(text, /Thank you for reaching out/);
    assert.equal(looksLikeAutomaticReceipt(text), true);
    assert.equal(classifyReplyBody(`What if the marketing mostly wrote itself?\n${text}`), "AUTO_REPLY");
    assert.equal(
      classifyReplyBody("Thank you for reaching out. What are your prices?"),
      "QUESTION"
    );
    assert.equal(
      classifyReplyBody("Out of office until Monday.\\nCan you send pricing?"),
      "QUESTION"
    );
    assert.equal(classifyReplyBody("Ticket received. Please unsubscribe me."), "UNSUBSCRIBE");
    const alert = formatAcquisitionReplyAlert({
      businessName: "Kriser's",
      replyText: text,
      reviewUrl: "https://sendfable.com/admin/acquisition/example",
    });
    assert.match(alert, /Kriser's replied/);
    assert.match(alert, /Thank you for reaching out/);
    assert.match(alert, /\[Review & Reply\]/);
    assert.match(alert, /Do not auto-reply/);
    assert.doesNotMatch(alert, /sesMessageId/);
    const poll = await import("node:fs").then((fs) =>
      fs.readFileSync("src/lib/acquisition/reply-imap.ts", "utf8")
    );
    assert.doesNotMatch(poll, /sendCaseyOwnerReply/);
  });

  it("appendUtmParams preserves casey UTMs onto signup", async () => {
    const { appendUtmParams } = await import("@/components/marketing/marketing-cta");
    const out = appendUtmParams(
      "/signup",
      "utm_source=casey&utm_medium=email&utm_campaign=acquisition&utm_content=v1a"
    );
    assert.match(out, /utm_source=casey/);
    assert.match(out, /\/signup\?/);
  });
});

describe("acquisition daily caps logic (pure)", () => {
  it("stage caps match autonomy plan", () => {
    const prevN = process.env.SENDFABLE_ACQUISITION_DAILY_NEW_LIMIT;
    const prevT = process.env.SENDFABLE_ACQUISITION_DAILY_TOTAL_LIMIT;
    delete process.env.SENDFABLE_ACQUISITION_DAILY_NEW_LIMIT;
    delete process.env.SENDFABLE_ACQUISITION_DAILY_TOTAL_LIMIT;
    assert.equal(acquisitionDailyNewLimit(1), 5);
    assert.equal(acquisitionDailyTotalLimit(1), 10);
    assert.equal(acquisitionDailyNewLimit(4), 20);
    assert.equal(acquisitionDailyTotalLimit(4), 40);
    if (prevN !== undefined) process.env.SENDFABLE_ACQUISITION_DAILY_NEW_LIMIT = prevN;
    if (prevT !== undefined) process.env.SENDFABLE_ACQUISITION_DAILY_TOTAL_LIMIT = prevT;
  });
});

describe("acquisition autonomy gates", () => {
  it("requires email domain to match website", async () => {
    const { emailMatchesWebsiteDomain, isUsBusinessState } = await import(
      "@/lib/acquisition/quality-gate"
    );
    assert.equal(emailMatchesWebsiteDomain("info@halfacrebeer.com", "halfacrebeer.com"), true);
    assert.equal(emailMatchesWebsiteDomain("owner@gmail.com", "halfacrebeer.com"), false);
    assert.equal(isUsBusinessState("IL"), true);
    assert.equal(isUsBusinessState("Ontario"), false);
  });

  it("ramp and pause helpers enforce sample and thresholds", async () => {
    const { canRampGiven, shouldHardPause, shouldReduceStage } = await import(
      "@/lib/acquisition/ramp"
    );
    assert.equal(
      canRampGiven({
        autoRamp: true,
        stage: 1,
        businessDaysInStage: 3,
        sent: 40,
        bounceRate: 0.01,
        complaintRate: 0,
        unsubRate: 0.01,
      }).eligible,
      true
    );
    assert.equal(
      canRampGiven({
        autoRamp: true,
        stage: 1,
        businessDaysInStage: 1,
        sent: 40,
        bounceRate: 0,
        complaintRate: 0,
        unsubRate: 0,
      }).eligible,
      false
    );
    assert.equal(
      shouldHardPause({
        sent: 50,
        bounceRate: 0.06,
        complaintRate: 0,
        unsubRate: 0,
        bounced: 3,
      }).pause,
      true
    );
    // One bounce at n=20 is 5% mathematically but should NOT hard-pause (noise).
    assert.equal(
      shouldHardPause({
        sent: 20,
        bounceRate: 0.05,
        complaintRate: 0,
        unsubRate: 0,
        bounced: 1,
      }).pause,
      false
    );
    // Unsub small-sample floor: 2/39 ≈ 5.13% must NOT hard-pause.
    assert.equal(
      shouldHardPause({
        sent: 39,
        bounceRate: 0,
        complaintRate: 0,
        unsubRate: 2 / 39,
        unsubscribed: 2,
      }).pause,
      false
    );
    assert.equal(
      shouldHardPause({
        sent: 39,
        bounceRate: 0,
        complaintRate: 0,
        unsubRate: 3 / 39,
        unsubscribed: 3,
      }).pause,
      true
    );
    assert.equal(
      shouldHardPause({
        sent: 80,
        bounceRate: 0,
        complaintRate: 0,
        unsubRate: 4 / 80,
        unsubscribed: 4,
      }).pause,
      true
    );
    // 4/99 ≈ 4.04% — below 5% hard rate.
    assert.equal(
      shouldHardPause({
        sent: 99,
        bounceRate: 0,
        complaintRate: 0,
        unsubRate: 4 / 99,
        unsubscribed: 4,
      }).pause,
      false
    );
    assert.equal(
      shouldHardPause({
        sent: 100,
        bounceRate: 0,
        complaintRate: 0,
        unsubRate: 5 / 100,
        unsubscribed: 5,
      }).pause,
      true
    );
    assert.equal(
      shouldHardPause({
        sent: 100,
        bounceRate: 0,
        complaintRate: 0,
        unsubRate: 4 / 100,
        unsubscribed: 4,
      }).pause,
      false
    );
    assert.equal(
      shouldHardPause({
        sent: 20,
        bounceRate: 0,
        complaintRate: 0,
        unsubRate: 2 / 20,
        unsubscribed: 2,
      }).pause,
      false
    );
    assert.equal(
      shouldHardPause({
        sent: 20,
        bounceRate: 0,
        complaintRate: 0,
        unsubRate: 1 / 20,
        unsubscribed: 1,
      }).pause,
      false
    );
    assert.equal(
      shouldReduceStage({ sent: 50, bounceRate: 0.03, unsubRate: 0 }),
      true
    );
    const { shouldAutoResumeRecoverablePause } = await import("@/lib/acquisition/ramp");
    assert.equal(
      shouldAutoResumeRecoverablePause({
        pauseReason: "bounce_rate_5.00%",
        rates: {
          sent: 15,
          bounced: 1,
          complained: 0,
          unsubscribed: 0,
          bounceRate: 1 / 15,
          complaintRate: 0,
          unsubRate: 0,
          sampleOk: false,
        },
      }),
      true
    );
    // Current prod window: 2/39 unsubs must auto-clear recoverable unsub hard pause.
    assert.equal(
      shouldAutoResumeRecoverablePause({
        pauseReason: "unsub_rate_5.13%",
        rates: {
          sent: 39,
          bounced: 0,
          complained: 0,
          unsubscribed: 2,
          bounceRate: 0,
          complaintRate: 0,
          unsubRate: 2 / 39,
          sampleOk: true,
        },
      }),
      true
    );
  });

  it("classifies reply bodies", async () => {
    const { classifyReplyBody } = await import("@/lib/acquisition/reply-imap");
    assert.equal(classifyReplyBody("Please unsubscribe me"), "UNSUBSCRIBE");
    assert.equal(classifyReplyBody("Sounds good — tell me more"), "POSITIVE");
    assert.equal(classifyReplyBody("Not interested"), "NOT_INTERESTED");
    assert.equal(classifyReplyBody("What does pricing look like?"), "QUESTION");
  });

  it("recognizes Casey acquisition replies inside support@ inbox", async () => {
    const { isCaseyAcquisitionInbound, extractRecipientEmails } = await import(
      "@/lib/acquisition/reply-imap"
    );
    const raw = [
      "Delivered-To: support@sendfable.com",
      "X-Original-To: casey@sendfable.com",
      "To: Casey at SendFable <casey@sendfable.com>",
      "From: owner@localbrew.test",
      "Subject: Re: Quick question about Local Brew",
      "",
      "Interested — tell me more",
    ].join("\r\n");
    const recipients = extractRecipientEmails(raw);
    assert.ok(recipients.includes("casey@sendfable.com"));
    assert.equal(
      isCaseyAcquisitionInbound({
        toRecipients: recipients,
        subject: "Re: Quick question about Local Brew",
        fromEmail: "owner@localbrew.test",
      }),
      true
    );
    assert.equal(
      isCaseyAcquisitionInbound({
        toRecipients: ["support@sendfable.com"],
        subject: "Website is down",
        fromEmail: "stranger@example.com",
      }),
      false
    );
  });
});
