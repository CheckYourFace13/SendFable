/**
 * Monthly prices at three list sizes, checked 2026-12-04 against public pages.
 * A cell is omitted (see source) when that page does not publish one monthly
 * price for that contact count. Do not fill those cells from memory.
 *
 * SendFable figures are not stored here. Render them from PLANS so they match /pricing.
 */

export const LIST_SIZE_CHECKED = "2026-12-04";

export const LIST_SIZE_COUNTS = [500, 2_500, 10_000] as const;
export type ListSizeCount = (typeof LIST_SIZE_COUNTS)[number];

export type ListSizeQuote = {
  /** Short price a reader can compare. No number unless the source states it. */
  text: string;
  /** Why this cell is or is not a single monthly price. */
  note: string;
};

export type ListSizeVendor = {
  id: string;
  name: string;
  pricingUrl: string;
  /** Extra source when the vendor publishes a machine-readable price list. */
  detailUrl?: string;
  quotes: Record<ListSizeCount, ListSizeQuote>;
};

export const LIST_SIZE_VENDORS: ListSizeVendor[] = [
  {
    id: "mailchimp",
    name: "Mailchimp",
    pricingUrl: "https://mailchimp.com/pricing/marketing/",
    quotes: {
      500: {
        text: "Essentials $13/mo, Standard $20/mo",
        note: "Those are the entry prices on the marketing pricing page. Free stops at 250 contacts, so 500 contacts is already a paid tier. The page does not show a separate 500-contact calculator total in the HTML.",
      },
      2_500: {
        text: "No single monthly price published",
        note: "Mailchimp prices this with a contact selector. The page we read did not print one dollar amount for 2,500 contacts.",
      },
      10_000: {
        text: "No single monthly price published",
        note: "The same page shows Premium at $350/mo as an entry display, and a note that 10,000+ contacts can save 15% for 12 months. That is not a 10,000-contact total.",
      },
    },
  },
  {
    id: "brevo",
    name: "Brevo",
    pricingUrl: "https://www.brevo.com/pricing/",
    detailUrl: "https://www.brevo.com/pricing.md",
    quotes: {
      500: {
        text: "Starter from $9/mo",
        note: "The pricing page lists Starter at $9 per month in USD. pricing.md (generated 2026-09-29, still matching those entry prices on 2026-12-04) says the 5,000-email Starter tier allows 500 contacts. Higher volumes cost more.",
      },
      2_500: {
        text: "No single monthly price published",
        note: "Brevo prices by email volume. The $9 figure is the entry Starter price, not a quote for 2,500 contacts.",
      },
      10_000: {
        text: "No single monthly price published",
        note: "A 10,000-contact list is still priced from send volume. Standard is listed from $18/mo and Professional from $499/mo, which are plan floors, not this list size.",
      },
    },
  },
  {
    id: "mailerlite",
    name: "MailerLite",
    pricingUrl: "https://www.mailerlite.com/pricing",
    detailUrl: "https://www.mailerlite.com/pricing.md",
    quotes: {
      500: {
        text: "Comfort $12/mo",
        note: "pricing.md (last updated 2026-09-08, fetched 2026-12-04) prices Comfort at $12/mo for 500 subscribers. Free stops at 250 active subscribers, so 500 is a paid tier. Yearly billing is listed at $10.80/mo.",
      },
      2_500: {
        text: "Comfort $33/mo",
        note: "Same table: Comfort monthly at 2,500 subscribers is $33. Yearly billing is listed at $29.70/mo.",
      },
      10_000: {
        text: "Comfort $89/mo",
        note: "Same table: Comfort monthly at 10,000 subscribers is $89. Yearly billing is listed at $80.10/mo. Power is a higher plan ($129/mo at this tier) and is not the comparison price here.",
      },
    },
  },
  {
    id: "emailoctopus",
    name: "EmailOctopus",
    pricingUrl: "https://emailoctopus.com/pricing",
    detailUrl: "https://emailoctopus.com/pricing.md",
    quotes: {
      500: {
        text: "$0",
        note: "pricing.md generated 4 December 2026: the free Starter plan includes up to 2,500 subscribers and 10,000 emails a month.",
      },
      2_500: {
        text: "$0",
        note: "2,500 subscribers is still inside that free Starter cap. Pro at the 1,001 to 2,500 band is $20/mo if you leave the free plan.",
      },
      10_000: {
        text: "Pro $44.50/mo",
        note: "USD monthly price for the 7,501 to 10,000 subscriber band, with 100,000 emails a month. Paying yearly is listed at $40/mo ($480 for the year). The $9/mo figure on the pricing page is the yearly price of the up-to-500 Pro band, not this tier.",
      },
    },
  },
];

export function listSizeLabel(count: ListSizeCount): string {
  return count.toLocaleString("en-US");
}
