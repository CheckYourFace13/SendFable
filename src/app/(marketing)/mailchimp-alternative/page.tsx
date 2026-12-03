import Link from "next/link";
import { Breadcrumbs } from "@/components/marketing/breadcrumbs";
import { Faq } from "@/components/marketing/faq";
import { MarketingCta } from "@/components/marketing/marketing-cta";
import { MailchimpCostCalculator } from "@/components/marketing/mailchimp-cost-calculator";
import { marketingPageMeta } from "@/components/marketing/json-ld";
import { getCompetitor } from "@/data/competitors";
import {
  COMPETITOR_MATRIX,
  PRICING_MATRIX_VERIFIED,
  estimateMonthlyAt,
  sendfableMatrixRow,
} from "@/data/competitors/pricing-matrix";
import { PLANS } from "@/lib/plans";

export const metadata = marketingPageMeta({
  title: "Mailchimp alternative for small businesses",
  description:
    "Looking for a Mailchimp alternative? SendFable offers simple campaigns, transparent pricing, and managed delivery, and we say where Mailchimp still wins.",
  path: "/mailchimp-alternative",
});

export default function MailchimpAlternativePage() {
  const mc = getCompetitor("mailchimp")!;
  const faqs = [
    {
      q: "Is SendFable a good Mailchimp alternative?",
      a: "Yes for small businesses that mainly need contacts, campaigns, forms, and analytics. No if you need Mailchimp’s broad suite, deep automations, or large integration marketplace.",
    },
    {
      q: "Will I save money vs Mailchimp?",
      a: `Often at practical tiers — for example SendFable Growth is $${PLANS.GROWTH.monthlyPrice}/mo for up to ${PLANS.GROWTH.contactCap.toLocaleString()} contacts — but Mailchimp promotions and overages change. Use the calculator and verify on Mailchimp.`,
    },
    ...mc.faqs,
  ];

  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Mailchimp alternative", href: "/mailchimp-alternative", current: true },
        ]}
      />
      <h1 className="font-display text-4xl font-bold tracking-tight text-ink">
        A Mailchimp alternative built for small businesses
      </h1>
      <p className="mt-4 text-lg text-ink/75">
        SendFable may be the better fit when you want simple, affordable email marketing for small
        businesses without buying a broad marketing suite. Mailchimp may be the better fit when you
        need mature automation, ecommerce tools, or agency-standard workflows.
      </p>

      <section className="mt-10 grid gap-6 sm:grid-cols-2 text-sm">
        <div>
          <h2 className="text-lg font-semibold">SendFable advantages</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-slate-700">
            {mc.sendfableStronger.map((s) => (
              <li key={s}>{s}</li>
            ))}
            <li>Any-email signup and sender verification</li>
            <li>From-rewrite for strict DMARC providers with Reply-To preserved</li>
            <li>Send Confidence checks, suppression, and one-click unsubscribe</li>
          </ul>
        </div>
        <div>
          <h2 className="text-lg font-semibold">Mailchimp advantages</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-slate-700">
            {mc.competitorStronger.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mt-12">
        <h2 className="text-xl font-semibold">Approximate pricing comparison</h2>
        <p className="mt-2 text-sm text-ink/70">
          Snapshot checked {mc.pricingLastChecked || PRICING_MATRIX_VERIFIED}. Only values from the
          same verified matrix SendFable already publishes. Verify live vendor calculators before
          you buy.{" "}
          <Link className="text-coral hover:underline" href="/compare/mailchimp">
            Full comparison
          </Link>
          {" · "}
          <Link className="text-coral hover:underline" href="/tools/email-pricing-calculator">
            Email pricing calculator
          </Link>
        </p>
        {(() => {
          const sf = sendfableMatrixRow();
          const mailchimp = COMPETITOR_MATRIX.find((r) => r.id === "mailchimp");
          const sizes = [500, 2_500, 10_000] as const;
          return (
            <div className="mt-4 overflow-x-auto rounded-xl border border-ink/10 text-sm">
              <table className="w-full min-w-[420px] text-left">
                <thead className="bg-parchment text-ink/70">
                  <tr>
                    <th className="px-3 py-2 font-medium">List size</th>
                    <th className="px-3 py-2 font-medium">SendFable</th>
                    <th className="px-3 py-2 font-medium">Mailchimp (approx.)</th>
                  </tr>
                </thead>
                <tbody>
                  {sizes.map((n) => {
                    const sfEst = estimateMonthlyAt(sf, n);
                    const mcEst = mailchimp
                      ? estimateMonthlyAt(mailchimp, n)
                      : { label: "Varies, verify current price" };
                    return (
                      <tr key={n} className="border-t border-ink/5">
                        <td className="px-3 py-2">{n.toLocaleString()} contacts</td>
                        <td className="px-3 py-2">{sfEst.label}</td>
                        <td className="px-3 py-2">{mcEst.label}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          );
        })()}
        <div className="mt-6">
          <MailchimpCostCalculator />
        </div>
      </section>

      <section className="mt-12 space-y-3 text-sm text-slate-700">
        <h2 className="text-xl font-semibold text-ink">What switching involves</h2>
        <p>
          Export your audience, import into SendFable, reconnect signup forms, and send a first
          campaign when you are ready. Use the guides below rather than guessing the export format.
        </p>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <Link className="text-coral hover:underline" href="/migrate/mailchimp">
              Migrate from Mailchimp
            </Link>
          </li>
          <li>
            <Link className="text-coral hover:underline" href="/guides/export-contacts-from-mailchimp">
              Export contacts from Mailchimp
            </Link>
          </li>
          <li>
            <Link className="text-coral hover:underline" href="/guides/import-mailchimp-contacts-to-sendfable">
              Import Mailchimp contacts into SendFable
            </Link>
          </li>
        </ul>
      </section>

      <section className="mt-12 space-y-3 text-sm text-slate-700">
        <h2 className="text-xl font-semibold text-ink">Who should stay on Mailchimp</h2>
        <p>
          Stay on Mailchimp if you depend on its broader marketing suite: deep multi-step
          automations, ecommerce-heavy journeys, large integration marketplace coverage, or an
          agency workflow already built around Mailchimp. SendFable is built for small businesses
          that mainly need contacts, campaigns, forms, and clear pricing — not a replacement for
          every Mailchimp feature.
        </p>
      </section>

      <p className="mt-10 text-sm text-slate-700">
        Want marketing that mostly writes itself?{" "}
        <Link className="text-coral hover:underline" href="/automated-email-marketing">
          See Scribe
        </Link>
        . Website changes become a campaign draft you approve before anything sends.
      </p>

      <ul className="mt-6 list-disc space-y-2 pl-5 text-sm text-slate-700">
        <li>
          <Link className="text-coral hover:underline" href="/mailchimp-pricing-alternative">
            Mailchimp pricing alternative
          </Link>
        </li>
      </ul>

      <section className="mt-12">
        <h2 className="text-2xl font-bold">FAQ</h2>
        <div className="mt-6">
          <Faq items={faqs} />
        </div>
      </section>
      <MarketingCta />
    </div>
  );
}
