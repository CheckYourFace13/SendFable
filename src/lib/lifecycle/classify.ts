import {
  LIFECYCLE_DORMANT_DAYS,
  type LifecycleStage,
  type LifecycleUserSnapshot,
  type MigrationSource,
} from "@/lib/lifecycle/types";

export function inferMigrationSource(sources: string[]): MigrationSource {
  const joined = sources.join(" ").toLowerCase();
  if (/mailchimp/.test(joined)) return "mailchimp";
  if (/mailerlite|mailer.?lite/.test(joined)) return "mailerlite";
  if (/brevo|sendinblue/.test(joined)) return "brevo";
  if (/import|csv|migrate|klaviyo|constant.?contact|getresponse/.test(joined)) {
    return "other";
  }
  return "none";
}

export function daysBetween(from: Date, to: Date): number {
  return Math.floor((to.getTime() - from.getTime()) / (24 * 60 * 60 * 1000));
}

/**
 * Assign exactly one primary lifecycle stage (most important next action).
 * Priority order is intentional — blockers and high-intent first.
 */
export function classifyLifecycleStage(
  s: Omit<LifecycleUserSnapshot, "stage" | "recommendedAction" | "daysSinceActivity"> & {
    daysSinceActivity?: number;
    now?: Date;
  }
): { stage: LifecycleStage; recommendedAction: string } {
  const now = s.now ?? new Date();
  const daysInactive =
    s.daysSinceActivity ?? daysBetween(s.lastActivityAt, now);

  if (s.checkoutStarted && !s.paid) {
    return {
      stage: "CHECKOUT_ABANDONED",
      recommendedAction: "Continue checkout for the selected plan",
    };
  }

  if (s.scribeAwaitingApproval > 0) {
    return {
      stage: "SCRIBE_USER",
      recommendedAction: "Review and send the pending Scribe draft",
    };
  }

  if (s.signupToolPublished) {
    return {
      stage: "SIGNUP_TOOL_USER",
      recommendedAction:
        s.signupToolContacts > 0
          ? "Send a campaign to Signup Tool contacts"
          : "Place Signup Tool where visitors can find it",
    };
  }

  if (!s.senderVerified) {
    if (s.contacts === 0 && s.signupTools === 0 && !s.testSent && s.campaignsSent === 0) {
      return {
        stage: "SIGNED_UP_ONLY",
        recommendedAction: "Verify sending email to unlock first send",
      };
    }
    return {
      stage: "NEEDS_SENDER",
      recommendedAction: "Verify sending email (sending is blocked until then)",
    };
  }

  if (s.subscribedContacts > 0 && s.campaignsSent === 0) {
    return {
      stage: "HAS_CONTACTS_NO_SEND",
      recommendedAction: "Create and send the first campaign",
    };
  }

  if (s.campaignsSent === 1) {
    return {
      stage: "FIRST_SEND_COMPLETE",
      recommendedAction: "Send a second campaign to build the habit",
    };
  }

  if (s.campaignsSent >= 2 && daysInactive >= LIFECYCLE_DORMANT_DAYS) {
    return {
      stage: "DORMANT_SENDER",
      recommendedAction: "Reuse a past campaign or let Scribe draft the next one",
    };
  }

  if (s.campaignsSent >= 2 && daysInactive < LIFECYCLE_DORMANT_DAYS) {
    return {
      stage: "ACTIVE_SENDER",
      recommendedAction: "Keep the sending cadence; optional soft upgrade later",
    };
  }

  if (
    s.senderVerified &&
    s.contacts === 0 &&
    !s.signupToolPublished
  ) {
    return {
      stage: "READY_FOR_CONTACTS",
      recommendedAction: "Import contacts or publish a Signup Tool",
    };
  }

  return {
    stage: "SIGNED_UP_ONLY",
    recommendedAction: "Complete the first setup step",
  };
}

export function stageToTemplate(
  stage: LifecycleStage
): import("@/lib/lifecycle/types").LifecycleTemplateId | null {
  switch (stage) {
    case "SIGNED_UP_ONLY":
      return "signed_up_idle";
    case "NEEDS_SENDER":
      return "sender_unverified";
    case "READY_FOR_CONTACTS":
      return "verified_no_audience";
    case "HAS_CONTACTS_NO_SEND":
      return "contacts_no_campaign";
    case "FIRST_SEND_COMPLETE":
      return "first_campaign_followup";
    case "DORMANT_SENDER":
      return "dormant_sender";
    case "SIGNUP_TOOL_USER":
      return "signup_tool_nudge";
    case "SCRIBE_USER":
      return "scribe_draft_pending";
    case "CHECKOUT_ABANDONED":
      return "checkout_abandoned";
    case "ACTIVE_SENDER":
      return null; // no lifecycle nudge while actively sending
    default:
      return null;
  }
}
