import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { classifyLifecycleStage, stageToTemplate } from "@/lib/lifecycle/classify";
import { isRealExternalCandidate } from "@/lib/lifecycle/exclude";
import { decideLifecycleEmail } from "@/lib/lifecycle/engine";
import { isStopConditionMet, renderLifecycleEmail } from "@/lib/lifecycle/templates";
import {
  signLifecycleUnsubToken,
  verifyLifecycleUnsubToken,
} from "@/lib/lifecycle/token";
import type { LifecycleUserSnapshot } from "@/lib/lifecycle/types";

function snap(
  over: Partial<LifecycleUserSnapshot> = {}
): LifecycleUserSnapshot {
  const base: LifecycleUserSnapshot = {
    userId: "u1",
    email: "owner@example-biz.com",
    name: "Alex",
    workspaceId: "w1",
    workspaceName: "Alex Bakery",
    plan: "FREE",
    signupAt: new Date("2026-09-01T00:00:00Z"),
    lastActivityAt: new Date("2026-09-01T00:00:00Z"),
    daysSinceActivity: 90,
    senderVerified: false,
    contacts: 0,
    subscribedContacts: 0,
    signupTools: 0,
    signupToolPublished: false,
    signupToolContacts: 0,
    testSent: false,
    campaignsSent: 0,
    lastCampaignAt: null,
    emailsSentTotal: 0,
    emailsSent30d: 0,
    scribeDrafts: 0,
    scribeAwaitingApproval: 0,
    migrationSource: "none",
    checkoutStarted: false,
    checkoutPlan: null,
    paid: false,
    lifecycleUnsubscribedAt: null,
    lifecycleMutedUntil: null,
    stage: "SIGNED_UP_ONLY",
    recommendedAction: "x",
  };
  const merged = { ...base, ...over };
  const { stage, recommendedAction } = classifyLifecycleStage(merged);
  return { ...merged, stage, recommendedAction };
}

describe("lifecycle exclude", () => {
  it("excludes cert/QA/smoke/internal", () => {
    assert.equal(
      isRealExternalCandidate({
        email: "chris+sfcert1@iscreamstudio.com",
        platformRole: "NONE",
        isInternal: false,
        workspaceName: "Cert WS",
      }),
      false
    );
    assert.equal(
      isRealExternalCandidate({
        email: "real@bakery.com",
        platformRole: "NONE",
        isInternal: false,
        workspaceName: "Sunrise Bakery",
      }),
      true
    );
  });
});

describe("lifecycle classify", () => {
  it("assigns HAS_CONTACTS_NO_SEND when verified with list", () => {
    const s = snap({
      senderVerified: true,
      contacts: 143,
      subscribedContacts: 143,
      campaignsSent: 0,
    });
    assert.equal(s.stage, "HAS_CONTACTS_NO_SEND");
    assert.equal(stageToTemplate(s.stage), "contacts_no_campaign");
  });

  it("prefers NEEDS_SENDER when contacts exist but sender missing", () => {
    const s = snap({ contacts: 50, subscribedContacts: 50, senderVerified: false });
    assert.equal(s.stage, "NEEDS_SENDER");
  });

  it("marks dormant after multiple sends + inactivity", () => {
    const s = snap({
      senderVerified: true,
      contacts: 20,
      subscribedContacts: 20,
      campaignsSent: 3,
      daysSinceActivity: 40,
    });
    assert.equal(s.stage, "DORMANT_SENDER");
  });

  it("prefers checkout abandoned", () => {
    const s = snap({
      checkoutStarted: true,
      paid: false,
      senderVerified: true,
      contacts: 10,
      subscribedContacts: 10,
    });
    assert.equal(s.stage, "CHECKOUT_ABANDONED");
  });
});

describe("lifecycle decide + stop", () => {
  it("frequency-caps skip", () => {
    const s = snap({
      senderVerified: true,
      contacts: 10,
      subscribedContacts: 10,
    });
    const d = decideLifecycleEmail(s, { lifecycleSendsLast5d: 1 });
    assert.equal(d.skip, true);
    assert.equal(d.skipReason, "max_1_per_5_days");
  });

  it("stop condition after first send", () => {
    const before = snap({
      senderVerified: true,
      contacts: 10,
      subscribedContacts: 10,
      campaignsSent: 0,
    });
    assert.equal(isStopConditionMet("contacts_no_campaign", before), false);
    const after = snap({
      senderVerified: true,
      contacts: 10,
      subscribedContacts: 10,
      campaignsSent: 1,
    });
    assert.equal(isStopConditionMet("contacts_no_campaign", after), true);
  });

  it("renders contact count without PII", () => {
    const s = snap({
      senderVerified: true,
      contacts: 143,
      subscribedContacts: 143,
    });
    const html = renderLifecycleEmail(
      "contacts_no_campaign",
      s,
      "https://sendfable.com/api/lifecycle/unsubscribe?token=x"
    );
    assert.match(html.subject, /143/);
    assert.match(html.bodyText, /143/);
    assert.doesNotMatch(html.html, /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i);
    assert.equal(html.primaryCtaLabel, "Create your first campaign");
    assert.equal(html.primaryCtaPath, "/campaigns/new");
  });

  it("mentions contact count when sender is unverified", () => {
    const s = snap({
      senderVerified: false,
      contacts: 372,
      subscribedContacts: 372,
    });
    const html = renderLifecycleEmail(
      "sender_unverified",
      s,
      "https://sendfable.com/api/lifecycle/unsubscribe?token=x"
    );
    assert.match(html.subject, /372/);
    assert.match(html.bodyText, /372 contacts/);
    assert.equal(html.primaryCtaPath, "/settings/senders");
    assert.equal(html.secondaryCtaLabel, null);
  });

  it("skips unsubscribed owners", () => {
    const s = snap({
      lifecycleUnsubscribedAt: new Date(),
      senderVerified: true,
      contacts: 5,
      subscribedContacts: 5,
    });
    const d = decideLifecycleEmail(s);
    assert.equal(d.skip, true);
    assert.equal(d.skipReason, "lifecycle_unsubscribed");
  });
});

describe("lifecycle unsub token", () => {
  it("round-trips", () => {
    const token = signLifecycleUnsubToken("user_abc");
    const parsed = verifyLifecycleUnsubToken(token);
    assert.equal(parsed?.userId, "user_abc");
    assert.equal(verifyLifecycleUnsubToken("bad"), null);
  });
});
