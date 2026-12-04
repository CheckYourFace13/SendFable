import { PLANS } from "@/lib/plans";

/**
 * Titles for page-one URLs that had impressions and no clicks.
 * Prices below are the ones checked on 2026-12-04 (see list-size-snapshot)
 * or SendFable plan prices. URLs and canonicals stay on the pages.
 */

export const PAGE_ONE_CHECKED = "2026-12-04";

export const COMPARE_HUB_TITLE = "Email tool prices at 500, 2,500, and 10,000 contacts";

export const COMPARE_HUB_DESCRIPTION =
  "SendFable is free through 500 contacts, $12 a month at 2,500, and $29 a month at 10,000. Competitor cells show a dated public price or say when the vendor does not publish one.";

export const PRICING_TITLE_LEAD = `Free for ${PLANS.FREE.contactCap.toLocaleString("en-US")} contacts, then $${PLANS.STARTER.monthlyPrice}, $${PLANS.GROWTH.monthlyPrice}, $${PLANS.PRO.monthlyPrice}, or $${PLANS.PRO_PLUS.monthlyPrice} a month`;

export const COMPARE_TITLE_BY_SLUG: Record<string, { title: string; description: string; lead: string }> = {
  mailchimp: {
    title: "SendFable vs Mailchimp: $0 at 500 contacts, Essentials shows $13 (checked 2026-12-04)",
    description:
      "At 500 contacts SendFable is still the free plan. Mailchimp's marketing pricing page showed Essentials at $13/mo and Standard at $20/mo on 2026-12-04. Free Mailchimp stops at 250 contacts.",
    lead: "At 500 contacts, SendFable is $0 on the free plan (500 contacts and 1,000 emails a month). On 2026-12-04 Mailchimp's marketing pricing page showed Essentials at $13 a month and Standard at $20 a month. Mailchimp Free stops at 250 contacts. Prices at 2,500 and 10,000 contacts are on Mailchimp's contact selector, not a single number we could quote.",
  },
  brevo: {
    title: "SendFable vs Brevo: $12 for 2,500 contacts, Starter from $9 (checked 2026-12-04)",
    description:
      "SendFable Starter is $12/mo for up to 2,500 contacts. Brevo's pricing page listed Starter from $9/mo on 2026-12-04 and prices by email volume, not by a matching contact tier.",
    lead: "SendFable Starter is $12 a month for up to 2,500 contacts and 10,000 emails. On 2026-12-04 Brevo listed Starter from $9 a month, Standard from $18, and Professional from $499. Those are plan floors. Brevo prices the rest by how many emails you send, so $9 is not a quote for a 2,500-contact list.",
  },
  emailoctopus: {
    title: "SendFable vs EmailOctopus: $12 at 2,500 contacts, their Free still covers it (checked 2026-12-04)",
    description:
      "EmailOctopus Free includes 2,500 subscribers (pricing.md generated 4 December 2026). SendFable Free stops at 500 contacts, then Starter is $12/mo. At 10,000 subscribers their Pro monthly price is $44.50.",
    lead: "EmailOctopus Free includes up to 2,500 subscribers and 10,000 emails a month (their pricing.md, generated 4 December 2026). SendFable Free stops at 500 contacts, so the same 2,500-person list is Starter at $12 a month. At 10,000 subscribers, EmailOctopus Pro is $44.50 a month on the monthly plan. SendFable Growth, which covers 10,000 contacts, is $29 a month.",
  },
  "mailchimp-vs-brevo": {
    title: "Mailchimp $13, Brevo from $9, SendFable $0 at 500 contacts (checked 2026-12-04)",
    description:
      "Entry prices checked 2026-12-04: Mailchimp Essentials $13/mo, Brevo Starter from $9/mo, SendFable free through 500 contacts. These are not the same billing model.",
    lead: "Checked 2026-12-04. At 500 contacts SendFable is still free. Mailchimp's pricing page showed Essentials at $13 a month (Free stops at 250 contacts). Brevo listed Starter from $9 a month and then prices by email volume. The three numbers are real, and they are not the same kind of plan.",
  },
};
