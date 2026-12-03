import Link from "next/link";
import { Breadcrumbs } from "@/components/marketing/breadcrumbs";
import { MarketingCta } from "@/components/marketing/marketing-cta";
import { PricingComparisonCalculator } from "@/components/marketing/pricing-comparison-calculator";
import { JsonLd, marketingPageMeta, webApplicationJsonLd } from "@/components/marketing/json-ld";
import { PRICING_MATRIX_VERIFIED } from "@/data/competitors/pricing-matrix";
import { isSmsPublicEnabled } from "@/lib/sms/flags";

export const metadata = marketingPageMeta({
  title: "Email pricing calculator",
  description:
    "Compare likely monthly email-marketing cost by list size. SendFable plans are current. Other providers use dated public snapshots.",
  path: "/tools/email-pricing-calculator",
});

export default function EmailPricingCalculatorPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <JsonLd data={webApplicationJsonLd({ name: "Email pricing calculator", path: "/tools/email-pricing-calculator" })} />
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Tools", href: "/tools" },
          { label: "Email pricing calculator", href: "/tools/email-pricing-calculator", current: true },
        ]}
      />
      <h1 className="font-display text-4xl font-bold tracking-tight text-ink">
        Email pricing calculator
      </h1>
      <p className="mt-4 max-w-3xl text-lg text-ink/75">
        Pick a list size. See the SendFable plan that fits, then a dated estimate for other tools.
        Figures for those tools were checked {PRICING_MATRIX_VERIFIED}. Confirm on each vendor’s
        site before you buy.
      </p>
      <p className="mt-3 text-sm">
        <Link href="/email-marketing-pricing-comparison" className="font-medium text-coral hover:underline">
          Full pricing comparison
        </Link>
      </p>
      <div className="mt-8">
        <PricingComparisonCalculator smsPublic={isSmsPublicEnabled()} />
      </div>
      <section className="mt-10 max-w-3xl space-y-3 text-sm text-slate-700">
        <h2 className="text-xl font-semibold text-ink">How it works</h2>
        <p>
          Choose your contact count, monthly emails, and what you need most. The calculator picks the
          SendFable plan whose published contact cap covers your list, then lines it up against other
          tools using dated public pricing snapshots. Annual billing shows SendFable’s effective
          monthly price.
        </p>
        <h2 className="text-xl font-semibold text-ink">What the result means</h2>
        <p>
          The SendFable figure is the plan price today. Other tools show an approximate or exact
          figure only where we could verify one. Where a vendor’s price depends on usage or
          promotions, the row says so and we do not claim a difference. Treat every estimate as a
          starting point and confirm it on the vendor’s own calculator. You can also see a fixed list
          size on the{" "}
          <Link href="/email-marketing-cost" className="text-coral hover:underline">
            email marketing cost
          </Link>{" "}
          pages.
        </p>
      </section>
      <MarketingCta
        title="Start on the plan that fits the list."
        body="Free includes a real contact cap and a real send cap. No credit card."
        primaryLabel="Start free"
        secondaryHref="/pricing"
        secondaryLabel="SendFable pricing"
      />
    </div>
  );
}
