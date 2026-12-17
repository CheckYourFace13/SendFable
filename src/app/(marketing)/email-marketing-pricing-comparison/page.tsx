import Link from "next/link";
import { Breadcrumbs } from "@/components/marketing/breadcrumbs";
import { MarketingCta } from "@/components/marketing/marketing-cta";
import { PricingMatrixTable } from "@/components/marketing/pricing-matrix-table";
import { marketingPageMeta, JsonLd } from "@/components/marketing/json-ld";
import {
  allMatrixRows,
  matrixDisclaimer,
  PRICING_MATRIX_VERIFIED,
  TRADEMARK_DISCLAIMER,
  LIST_SIZE_PAGES,
  pairComparisons as pairComparisonRows,
} from "@/data/competitors/pricing-matrix";
import { PLANS } from "@/lib/plans";
import { Text20Hint } from "@/components/marketing/text20-hint";
import { ListSizePriceTable } from "@/components/marketing/list-size-price-table";
import { LIST_SIZE_CHECKED } from "@/data/competitors/list-size-snapshot";

const year = new Date().getFullYear();

export const metadata = marketingPageMeta({
  title: `Email Marketing Pricing Comparison (${year})`,
  description:
    "Compare SendFable with Mailchimp, Constant Contact, Brevo, MailerLite, Klaviyo and others: dated public pricing plus an interactive calculator.",
  path: "/email-marketing-pricing-comparison",
});

export default function EmailMarketingPricingComparisonPage() {
  const rows = allMatrixRows();
  const itemList = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: rows.map((r, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: r.name,
      url: r.compareHref
        ? `https://sendfable.com${r.compareHref}`
        : r.pricingUrl,
    })),
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <JsonLd data={itemList} />

      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          {
            label: "Pricing comparison",
            href: "/email-marketing-pricing-comparison",
            current: true,
          },
        ]}
      />

      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal">
        Pricing hub
      </p>
      <h1 className="mt-2 font-display text-4xl font-bold tracking-tight text-ink sm:text-5xl">
        Email marketing pricing comparison
      </h1>
      <p className="mt-4 max-w-3xl text-lg text-ink/75">
        Free caps, entry paid plans, SMS notes, and “varies” where a single published price is not
        available. The list-size table was checked {LIST_SIZE_CHECKED}. The wider feature table is
        the {PRICING_MATRIX_VERIFIED} snapshot. Confirm on each vendor’s site before you buy.
      </p>

      <div className="mt-8 flex flex-wrap gap-3">
        <Link
          href="/signup"
          className="inline-flex rounded-lg bg-coral-solid px-5 py-2.5 text-sm font-semibold text-white hover:bg-coral-hover"
        >
          Start free — {PLANS.FREE.contactCap} contacts
        </Link>
        <Link
          href="/pricing"
          className="inline-flex rounded-lg border border-ink/15 px-5 py-2.5 text-sm font-semibold text-ink hover:bg-parchment"
        >
          SendFable pricing
        </Link>
      </div>

      <section className="mt-12">
        <h2 className="font-display text-2xl font-bold text-ink">
          Monthly price at 500, 2,500, and 10,000 contacts
        </h2>
        <p className="mt-2 max-w-3xl text-sm text-ink/70">
          Checked {LIST_SIZE_CHECKED}. SendFable&apos;s column is the plan on{" "}
          <Link href="/pricing" className="text-coral hover:underline">
            /pricing
          </Link>{" "}
          that covers that list. Other cells are a published monthly price, or a plain statement
          that the vendor does not print one number for that list size. The wider table further
          down is the older feature snapshot from {PRICING_MATRIX_VERIFIED}. It is not a second
          check of these three rows.
        </p>
        <ListSizePriceTable />
        <p className="mt-4">
          <Link
            href="/tools/email-pricing-calculator"
            className="inline-flex rounded-lg bg-coral-solid px-5 py-2.5 text-sm font-semibold text-white hover:bg-coral-hover"
          >
            Open the email pricing calculator
          </Link>
        </p>
      </section>

      <section className="mt-12 max-w-3xl">
        <h2 className="font-display text-2xl font-bold text-ink">Email blast pricing</h2>
        <p className="mt-3 text-sm leading-relaxed text-ink/75">
          An email blast on SendFable is a campaign: one email to the people who asked for it.
          There is no separate blast fee and no per-message add-on on top of the plan. One email
          to one person counts as one send. Allowances reset each calendar month, and unused sends
          do not roll over.
        </p>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-ink/75">
          <li>
            Free: {PLANS.FREE.contactCap.toLocaleString()} contacts and{" "}
            {PLANS.FREE.emailsPerMonth.toLocaleString()} sends a month, ${PLANS.FREE.monthlyPrice}
          </li>
          <li>
            Starter: {PLANS.STARTER.contactCap.toLocaleString()} contacts and{" "}
            {PLANS.STARTER.emailsPerMonth.toLocaleString()} sends a month, $
            {PLANS.STARTER.monthlyPrice}/mo
          </li>
          <li>
            Growth: {PLANS.GROWTH.contactCap.toLocaleString()} contacts and{" "}
            {PLANS.GROWTH.emailsPerMonth.toLocaleString()} sends a month, $
            {PLANS.GROWTH.monthlyPrice}/mo
          </li>
        </ul>
        <p className="mt-3 text-sm leading-relaxed text-ink/75">
          A blast to 500 people fits the free plan if you are still under 500 contacts and have
          not used the monthly send cap. A blast to 2,500 people needs Starter. A blast to 10,000
          people needs Growth, which includes 40,000 sends a month. If one send would pass the
          monthly cap, upgrade before you launch. Other companies often price a blast by contacts
          or by email volume, and several of them do not publish one number for a given list. Use
          the table above, then confirm on their site. The{" "}
          <Link href="/tools/email-pricing-calculator" className="text-coral hover:underline">
            email pricing calculator
          </Link>{" "}
          applies the same SendFable plans to a list size you type in.
        </p>
      </section>

      <PricingMatrixTable rows={rows} />

      <p className="mt-4 text-xs text-ink/55">{matrixDisclaimer()}</p>

      <section className="mt-14 rounded-2xl border border-ink/10 bg-white p-6">
        <Text20Hint />
        <h2 className="font-display text-2xl font-bold text-ink">Estimate a monthly cost</h2>
        <p className="mt-2 max-w-2xl text-sm text-ink/70">
          The calculator is its own page. This one stays the comparison: the table, the dated
          snapshots, and where each tool fits.
        </p>
        <Link
          href="/tools/email-pricing-calculator"
          className="mt-4 inline-flex rounded-lg bg-coral-solid px-5 py-2.5 text-sm font-semibold text-white hover:bg-coral-hover"
        >
          Open the email pricing calculator
        </Link>
      </section>

      <section className="mt-14">
        <h2 className="font-display text-2xl font-bold text-ink">Cost by list size</h2>
        <p className="mt-2 text-sm text-ink/65">
          What does email marketing software cost at common contact counts?
        </p>
        <ul className="mt-4 flex flex-wrap gap-3 text-sm">
          {LIST_SIZE_PAGES.map((n) => (
            <li key={n}>
              <Link
                className="rounded-lg border border-ink/10 px-3 py-1.5 text-coral hover:bg-parchment"
                href={`/email-marketing-cost/${n}-contacts`}
              >
                {n.toLocaleString()} contacts
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-14">
        <h2 className="font-display text-2xl font-bold text-ink">Where SendFable fits</h2>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-ink/75">
          <li>Simple signup — name, email, password; no credit card on Free</li>
          <li>
            Free: {PLANS.FREE.contactCap} contacts · {PLANS.FREE.emailsPerMonth.toLocaleString()}{" "}
            emails/mo
          </li>
          <li>
            Starter ${PLANS.STARTER.monthlyPrice}/mo · {PLANS.STARTER.contactCap.toLocaleString()}{" "}
            contacts · {PLANS.STARTER.emailsPerMonth.toLocaleString()} emails/mo
          </li>
          <li>Campaign-first UI, Simple Mode, Send Confidence, CSV import, hosted signup tools</li>
          <li>
            Email, Text, or Both. Scribe is a 3-month free trial on Free (1 campaign a
            month), then a monthly allowance on paid plans. Nothing sends until you choose Send now or schedule it.
          </li>
        </ul>
        <h3 className="mt-8 text-lg font-semibold text-ink">Where others may win</h3>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-ink/75">
          <li>Sender — currently larger free contact/send allowance</li>
          <li>Mailchimp — integration ecosystem and deep automations</li>
          <li>Klaviyo — ecommerce/CDP depth</li>
          <li>HubSpot — full CRM suite</li>
          <li>Kit — creator monetization and large free subscriber allowance</li>
        </ul>
      </section>

      <section className="mt-14">
        <h2 className="font-display text-2xl font-bold text-ink">Comparisons that sit next to this table</h2>
        <ul className="mt-4 list-disc space-y-2 pl-5 text-sm text-ink/75">
          <li>
            <Link className="text-coral hover:underline" href="/compare/moosend">
              SendFable vs Moosend
            </Link>
          </li>
          {pairComparisonRows().map((pair) => (
            <li key={pair.slug}>
              <Link className="text-coral hover:underline" href={`/compare/${pair.slug}`}>
                {pair.title}
              </Link>
            </li>
          ))}
          <li>
            <Link className="text-coral hover:underline" href="/mailchimp-pricing-alternative">
              Mailchimp pricing alternative
            </Link>
          </li>
        </ul>
      </section>

      <p className="mt-10 text-xs text-ink/45">{TRADEMARK_DISCLAIMER}</p>
      <MarketingCta />
    </div>
  );
}
