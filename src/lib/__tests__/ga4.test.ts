import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { mapToGaEvent, scrubGaProps, sanitizePageForGa } from "@/lib/ga4";

describe("ga4 helpers", () => {
  it("maps internal events to GA4 names", () => {
    assert.equal(mapToGaEvent("try_page_view"), "try_signup_tool_view");
    assert.equal(mapToGaEvent("signup_completed"), "sign_up");
    assert.equal(mapToGaEvent("checkout_started"), "begin_checkout");
    assert.equal(mapToGaEvent("first_campaign_sent"), "first_campaign_sent");
  });

  it("scrubs PII-like props", () => {
    const clean = scrubGaProps({
      plan: "STARTER",
      email: "a@b.com",
      note: "secret",
      token: "abc",
      value: 29,
    });
    assert.equal(clean.plan, "STARTER");
    assert.equal(clean.value, 29);
    assert.equal(clean.email, undefined);
    assert.equal(clean.note, undefined);
    assert.equal(clean.token, undefined);
  });

  it("sanitizes sensitive query params but keeps UTMs and plan", () => {
    const { page_path, page_location } = sanitizePageForGa(
      "https://sendfable.com/login?callbackUrl=%2Fapi%2Fsecret&token=abc&email=a%40b.com&utm_source=google&plan=STARTER&interval=month&code=TEXT20"
    );
    assert.match(page_path, /utm_source=google/);
    assert.match(page_path, /plan=STARTER/);
    assert.match(page_path, /code=TEXT20/);
    assert.doesNotMatch(page_path, /token=/);
    assert.doesNotMatch(page_path, /callbackUrl=/i);
    assert.doesNotMatch(page_path, /email=/i);
    assert.doesNotMatch(page_location, /callbackUrl|token=|email=/i);
    assert.match(page_location, /^https:\/\/sendfable\.com\/login\?/);
  });
});
