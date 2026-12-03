/** Central owner lifecycle — one stage, one next email. */

export const LIFECYCLE_STAGES = [
  "SIGNED_UP_ONLY",
  "NEEDS_SENDER",
  "READY_FOR_CONTACTS",
  "HAS_CONTACTS_NO_SEND",
  "FIRST_SEND_COMPLETE",
  "ACTIVE_SENDER",
  "DORMANT_SENDER",
  "SIGNUP_TOOL_USER",
  "SCRIBE_USER",
  "CHECKOUT_ABANDONED",
] as const;

export type LifecycleStage = (typeof LIFECYCLE_STAGES)[number];

export const LIFECYCLE_TEMPLATES = [
  "signed_up_idle",
  "sender_unverified",
  "verified_no_audience",
  "contacts_no_campaign",
  "first_campaign_followup",
  "dormant_sender",
  "signup_tool_nudge",
  "scribe_draft_pending",
  "checkout_abandoned",
] as const;

export type LifecycleTemplateId = (typeof LIFECYCLE_TEMPLATES)[number];

export type MigrationSource =
  | "mailchimp"
  | "mailerlite"
  | "brevo"
  | "other"
  | "none";

export type LifecycleUserSnapshot = {
  userId: string;
  email: string;
  name: string | null;
  workspaceId: string;
  workspaceName: string;
  plan: string;
  signupAt: Date;
  lastActivityAt: Date;
  daysSinceActivity: number;
  senderVerified: boolean;
  contacts: number;
  subscribedContacts: number;
  signupTools: number;
  signupToolPublished: boolean;
  signupToolContacts: number;
  testSent: boolean;
  campaignsSent: number;
  lastCampaignAt: Date | null;
  emailsSentTotal: number;
  emailsSent30d: number;
  scribeDrafts: number;
  scribeAwaitingApproval: number;
  migrationSource: MigrationSource;
  checkoutStarted: boolean;
  checkoutPlan: string | null;
  paid: boolean;
  lifecycleUnsubscribedAt: Date | null;
  lifecycleMutedUntil: Date | null;
  stage: LifecycleStage;
  recommendedAction: string;
};

export type LifecycleDecision = {
  userId: string;
  workspaceId: string;
  email: string;
  workspaceName: string;
  stage: LifecycleStage;
  templateId: LifecycleTemplateId;
  subject: string;
  primaryCtaLabel: string;
  primaryCtaPath: string;
  reason: string;
  skip?: boolean;
  skipReason?: string;
};

export const LIFECYCLE_MAX_PER_5_DAYS = 1;
export const LIFECYCLE_MAX_PER_30_DAYS = 3;
export const LIFECYCLE_DORMANT_DAYS = 14;
export const LIFECYCLE_SIGNED_UP_IDLE_HOURS = 24;
export const LIFECYCLE_FIRST_FOLLOWUP_DAYS = 5;
export const LIFECYCLE_INITIAL_DAILY_CAP = 5;
