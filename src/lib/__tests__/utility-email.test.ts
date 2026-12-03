import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { buildInitialEmail } from "@/lib/acquisition/personalize";
import {
  UTILITY_EMAIL_CTA,
  coreMarketingWordCount,
  greeting,
  renderUtilitySignupEmail,
  utilityEmailCopy,
} from "@/lib/acquisition/utility-email";
import { ACQUISITION_PREFERRED_FROM } from "@/lib/acquisition/flags";

describe("utility signup email", () => {
  it("uses four differentiated outreach angles", () => {
    assert.equal(utilityEmailCopy("restaurant").angle, "website_signup");
    assert.equal(utilityEmailCopy("restaurant").subject, "Put a signup on your website");
    assert.equal(utilityEmailCopy("band").angle, "event_promo");
    assert.equal(utilityEmailCopy("band").subject, "Collect signups for your next event");
    assert.equal(
      utilityEmailCopy("retail", {
        claim: "I noticed your Mailchimp signup form.",
        evidence: "mailchimp embed",
      }).angle,
      "migration"
    );
    assert.equal(
      utilityEmailCopy("cafe", {
        claim: "I noticed you already have a newsletter signup on your site.",
        evidence: "newsletter form",
      }).angle,
      "newsletter"
    );
  });

  it("greets without a business name", () => {
    assert.equal(greeting(), "Hi,");
    assert.equal(greeting("Ada"), "Hi Ada,");
    const mail = renderUtilitySignupEmail({
      businessName: "KarPool Band",
      category: "band",
      ctaUrl: "https://sendfable.com/try/signup-tool",
      unsubUrl: "https://sendfable.com/u",
    });
    assert.match(mail.html, />Hi,</);
    assert.doesNotMatch(mail.html, /Hi KarPool Band/);
  });

  it("looks like a real website signup, not a dashboard", () => {
    const mail = renderUtilitySignupEmail({
      businessName: "KarPool Band",
      category: "band",
      ctaUrl: "https://sendfable.com/try/signup-tool?type=band",
      unsubUrl: "https://sendfable.com/u",
    });
    assert.ok(coreMarketingWordCount(mail.copy) >= 40);
    assert.ok(coreMarketingWordCount(mail.copy) <= 65);
    assert.equal(UTILITY_EMAIL_CTA, "Try it on your website");
    assert.match(mail.html, /Put an event signup right on your website/);
    assert.match(mail.html, /KarPool Band/);
    assert.match(mail.html, /Get show dates &amp; band news/);
    assert.match(mail.html, /yoursite.com/);
    assert.match(mail.html, /email address/);
    assert.match(mail.html, /Join the fan list/);
    assert.match(mail.html, /No spam. Unsubscribe anytime/);
    assert.match(mail.html, /Fans/);
    assert.match(mail.html, /Venues/);
    assert.match(mail.html, /Your contacts stay yours/);
    assert.match(mail.html, /turn your content into campaigns/);
    assert.match(mail.html, /Send now or schedule it/);
    assert.match(mail.html, new RegExp(UTILITY_EMAIL_CTA));
    assert.match(mail.html, /https:\/\/sendfable.com\/try\/signup-tool\?type=band/);
    assert.match(mail.html, />Unsubscribe</);
    assert.match(mail.html, /SendFable is operated by iScream Studio INC/);
    assert.match(mail.html, /1364 Patriot Blvd/);
    assert.match(mail.html, /Free to start/);
    assert.doesNotMatch(mail.html, /See how it works/);
    assert.doesNotMatch(mail.html, /Activate/);
    assert.doesNotMatch(mail.html, /Create account/);
    assert.doesNotMatch(mail.html, /Start writing/);
    assert.doesNotMatch(mail.html, /dashboard/i);
    assert.match(mail.text, /Unsubscribe:/);
    assert.match(mail.text, /Fans join one audience/);
  });

  it("keeps Casey From on the aligned send domain", () => {
    assert.equal(ACQUISITION_PREFERRED_FROM, "Casey at SendFable <casey@sendfable.com>");
    const send = readFileSync(join(process.cwd(), "src/lib/acquisition/send.ts"), "utf8");
    assert.match(send, /renderUtilitySignupEmail/);
    assert.match(send, /List-Unsubscribe-Post/);
    assert.match(send, /envelopeFrom: sender\.envelopeFrom/);
    const built = buildInitialEmail(
      {
        businessName: "KarPool Band",
        category: "band",
        claim: "I came across your band site.",
        evidence: "public website",
        sourceUrl: "https://karpool.example",
      },
      { unsubUrl: "https://sendfable.com/u", copyVersion: "utility_signup" }
    );
    assert.equal(built.subject, "Collect signups for your next event");
    assert.match(built.bodyText, /Send now or schedule it/);
    assert.match(built.bodyText, /Try it on your website/);
    assert.doesNotMatch(built.bodyText, /Hi KarPool Band/);
  });
});
