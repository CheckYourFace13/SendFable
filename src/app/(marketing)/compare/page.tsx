import Link from "next/link";
import { Breadcrumbs } from "@/components/marketing/breadcrumbs";
import { MarketingCta } from "@/components/marketing/marketing-cta";
import { marketingPageMeta } from "@/components/marketing/json-ld";
import { listPublicCompetitors, COMPARISON_DISCLAIMER } from "@/data/competitors";
import { pairComparisons } from "@/data/competitors/pricing-matrix";
import { SENDFABLE_FACTS } from "@/data/sendfable-facts";
import { COMPARE_HUB_DESCRIPTION, COMPARE_HUB_TITLE } from "@/data/page-one-titles";
import { PLANS } from "@/lib/plans";
import { LIST_SIZE_CHECKED } from "@/data/competitors/list-size-snapshot";

export const metadata = marketingPageMeta({
  title: COMPARE_HUB_TITLE,
  description: COMPARE_HUB_DESCRIPTION,
  path: "/compare",
});

export default function CompareHubPage() {
  const competitors = listPublicCompetitors().sort((a, b) => a.name.localeCompare(b.name));
  const pairs = pairComparisons();

  return (
    <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Compare", href: "/compare", current: true },
        ]}
      />
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal">Comparisons</p>
      <h1 className="mt-2 font-display text-4xl font-bold tracking-tight text-ink">
        Email tool prices at 500, 2,500, and 10,000 contacts
      </h1>
      <p className="mt-4 text-lg text-ink/70">
        SendFable is ${PLANS.FREE.monthlyPrice} through {PLANS.FREE.contactCap.toLocaleString()}{" "}
        contacts, ${PLANS.STARTER.monthlyPrice}/mo at {PLANS.STARTER.contactCap.toLocaleString()}{" "}
        contacts, and ${PLANS.GROWTH.monthlyPrice}/mo at {PLANS.GROWTH.contactCap.toLocaleString()}{" "}
        contacts. Competitor prices checked {LIST_SIZE_CHECKED} are on the{" "}
        <Link className="text-coral hover:underline" href="/email-marketing-pricing-comparison">
          pricing comparison
        </Link>
        , with a source link on each figure we could verify. {SENDFABLE_FACTS.positioning} We say
        where competitors are stronger, and where SendFable may be the better fit. Differentiator:{" "}
        <Link className="text-coral hover:underline" href="/automated-email-marketing">
          Scribe
        </Link>{" "}
        turns website updates into approval-gated campaigns.
      </p>
      <p className="mt-3 text-sm text-ink/55">{COMPARISON_DISCLAIMER}</p>

      <ul className="mt-10 grid gap-4 sm:grid-cols-2">
        {competitors.map((c) => (
          <li key={c.slug} className="rounded-xl border border-ink/10 bg-page p-5">
            <h2 className="font-display text-xl text-ink">
              <Link className="hover:text-coral" href={`/compare/${c.slug}`}>
                SendFable vs {c.name}
              </Link>
            </h2>
            <p className="mt-2 text-sm text-ink/70 line-clamp-3">{c.shortAnswer}</p>
            <p className="mt-3 text-xs text-ink/50">Pricing checked {c.pricingLastChecked}</p>
            <Link
              className="mt-3 inline-flex text-sm font-medium text-coral underline-offset-2 hover:underline"
              href={`/compare/${c.slug}`}
            >
              Read comparison
            </Link>
          </li>
        ))}
      </ul>

      <section className="mt-14">
        <h2 className="text-2xl font-semibold">Mailchimp vs other tools</h2>
        <ul className="mt-4 list-disc space-y-2 pl-5 text-sm text-slate-700">
          {pairs.map((p) => (
            <li key={p.slug}>
              <Link className="text-coral hover:underline" href={`/compare/${p.slug}`}>
                {p.title}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-14">
        <h2 className="text-2xl font-semibold">Also useful</h2>
        <ul className="mt-4 list-disc space-y-2 pl-5 text-sm text-slate-700">
          <li>
            <Link className="text-coral hover:underline" href="/email-marketing-pricing-comparison">
              Email marketing pricing comparison
            </Link>
          </li>
          <li>
            <Link className="text-coral hover:underline" href="/best-email-marketing-software">
              Best email marketing software by use case
            </Link>
          </li>
          <li>
            <Link className="text-coral hover:underline" href="/mailchimp-alternative">
              Mailchimp alternative for small businesses
            </Link>
          </li>
          <li>
            <Link className="text-coral hover:underline" href="/pricing">
              SendFable pricing
            </Link>
          </li>
          <li>
            <Link className="text-coral hover:underline" href="/migrate">
              Migration help
            </Link>
          </li>
        </ul>
      </section>

      <MarketingCta />
    </div>
  );
}
