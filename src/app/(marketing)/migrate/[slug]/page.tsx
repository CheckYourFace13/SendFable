import { notFound } from "next/navigation";
import Link from "next/link";
import { Breadcrumbs } from "@/components/marketing/breadcrumbs";
import { MarketingCta } from "@/components/marketing/marketing-cta";
import { Faq } from "@/components/marketing/faq";
import { marketingPageMeta } from "@/components/marketing/json-ld";
import { getCompetitor } from "@/data/competitors";
import { migrateSlugs } from "@/data/competitors/pricing-matrix";
import {
  contactsMigratePath,
  moveListCtaLabel,
  parseMigrateFrom,
  signupWithMigrateFrom,
} from "@/lib/migrate-from-intent";

/** Dynamic migrate guides — static /migrate/mailchimp keeps priority. */
export function generateStaticParams() {
  return migrateSlugs()
    .filter((s) => s !== "mailchimp")
    .map((slug) => ({ slug }));
}

export function generateMetadata({ params }: { params: { slug: string } }) {
  const c = getCompetitor(params.slug);
  if (!c || !migrateSlugs().includes(params.slug)) return { title: "Migrate" };
  if (params.slug === "kit") {
    return marketingPageMeta({
      title: "Migrate from Kit (ConvertKit) to SendFable",
      description:
        "Export confirmed Kit subscribers as CSV, map email, first name, status, and tags with SendFable’s Kit preset, and leave sequences and commerce in Kit.",
      path: "/migrate/kit",
    });
  }
  return marketingPageMeta({
    title: `Migrate from ${c.name} to SendFable`,
    description: `How to export contacts from ${c.name} and import into SendFable without bringing suppressed or unsubscribed people as active.`,
    path: `/migrate/${c.slug}`,
  });
}

const VENDOR_STEPS: Record<string, string[]> = {
  "constant-contact": [
    "Open Contacts and use Export to download a CSV of the lists you own.",
    "Include subscription/status columns when available.",
    "Export suppression or unsubscribe lists separately if your account provides them.",
  ],
  brevo: [
    "From Contacts, export your lists as CSV.",
    "Include email, first/last name, and any attributes you want as tags.",
    "Export blocked/blacklisted contacts so you can keep them suppressed in SendFable.",
  ],
  mailerlite: [
    "Export subscribers from Subscribers or Groups.",
    "Include groups/fields you want to map to SendFable tags.",
    "Keep unsubscribed and bounced contacts out of the active import file.",
  ],
  klaviyo: [
    "Export profiles from Audience carefully — prefer consented email marketers only.",
    "Do not import suppressed or SMS-only profiles as email-active contacts.",
    "Rebuild flows; ecommerce events will not migrate 1:1.",
  ],
  activecampaign: [
    "Export contacts from Contacts → Export / advanced search.",
    "Map lists and tags into SendFable tags.",
    "Leave unsubscribed and bounced contacts suppressed — do not re-activate them.",
  ],
  omnisend: [
    "Export audience from Audience → export tools.",
    "Preserve consent and channel preferences where possible.",
    "Rebuild ecommerce automations after import.",
  ],
  getresponse: [
    "Export contacts from Contacts.",
    "Include custom fields you need as tags.",
    "Pause overlapping automations before your first SendFable send.",
  ],
  aweber: [
    "Export subscribers from List Options → Export.",
    "Bring tags/ad tracking fields if useful.",
    "Keep unsubscribed lists separate from active imports.",
  ],
  "campaign-monitor": [
    "Export subscribers from Lists & subscribers.",
    "Include custom fields for tagging.",
    "Rebuild client journeys rather than expecting full history import.",
  ],
  sender: [
    "Export subscribers from Subscribers.",
    "Map groups to SendFable tags.",
    "Preserve opt-outs — never import them as subscribed.",
  ],
  kit: [
    "Open Subscribers, set Status to Confirmed subscriber, select the page checkbox, then choose Select all so the export is not limited to one page.",
    "Open the three-dot menu and choose Export. Kit emails a CSV download link to the account email. The link expires after five days.",
    "The CSV includes email address, first name, status, tags, created date, location, attribution, and custom fields. Use the confirmed-subscriber file for the active import.",
  ],
};

/** Platform-specific carry-over notes. Only vendors with verified export docs and a SendFable mapping preset. */
const TRANSFER: Record<string, { carries: string[]; stays: string[] }> = {
  kit: {
    carries: [
      "Email address, first name, and tags, using SendFable’s Kit CSV preset.",
      "Status when the cell is active or confirmed (subscribed), or inactive, cancelled, bounced, or complained (kept restricted — not turned back into subscribed).",
      "A last-name column if the export includes one. Kit’s default export lists first name, not a separate last name.",
    ],
    stays: [
      "Sequences, broadcasts, forms, landing pages, products, and visual automations. There is no live Kit sync.",
      "Open and click history, subscriber location, attribution, created date, and custom fields. The Kit preset does not store those as contact fields.",
      "Commerce and creator monetization. Those stay in Kit.",
    ],
  },
};

export default function MigrateSlugPage({ params }: { params: { slug: string } }) {
  if (params.slug === "mailchimp") notFound(); // served by static page
  const c = getCompetitor(params.slug);
  if (!c || !migrateSlugs().includes(params.slug)) notFound();

  const steps = VENDOR_STEPS[params.slug] || [
    "Export a CSV of consented contacts from your current provider.",
    "Include email, first name, last name, and tags when available.",
    "Import into SendFable with column mapping; preview before confirm.",
  ];
  const transfer = TRANSFER[params.slug];

  const faqs = [
    {
      q: `Can I import unsubscribed ${c.name} contacts as active?`,
      a: "No. Keep unsubscribed, complained, and hard-bounced addresses suppressed. Importing them as subscribed violates permission-based email practices and SendFable’s terms.",
    },
    {
      q: "What fields should I preserve?",
      a: "Email, first/last name, tags, and any subscription status you can map. Consent evidence should stay in your records even if it is not a CSV column.",
    },
    {
      q: `Will my ${c.name} automations transfer?`,
      a: "Usually not 1:1. Rebuild important journeys as SendFable campaigns or simple follow-ups after your list is clean.",
    },
  ];

  const path = `/migrate/${c.slug}`;
  const migrateProvider = parseMigrateFrom(c.slug);
  const signupHref = migrateProvider ? signupWithMigrateFrom(migrateProvider) : "/signup";
  const signupLabel = migrateProvider ? moveListCtaLabel(migrateProvider) : "Start free and import CSV";

  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Migrate", href: "/migrate" },
          { label: c.name, href: path, current: true },
        ]}
      />
      <h1 className="font-display text-4xl font-bold tracking-tight text-ink">
        Migrate from {c.name} to SendFable
      </h1>
      <p className="mt-4 text-lg text-ink/75">
        Export opted-in contacts from {c.name}, keep suppressions intact, and import via SendFable
        CSV mapping. Do not import purchased lists.
      </p>

      <h2 className="mt-10 text-xl font-semibold">{c.name}-specific export steps</h2>
      <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-ink/80">
        {steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>

      {transfer ? (
        <>
          <h2 className="mt-10 text-xl font-semibold">What transfers</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-ink/80">
            {transfer.carries.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <h2 className="mt-10 text-xl font-semibold">What does not transfer</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-ink/80">
            {transfer.stays.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-ink/60">
            Export steps follow Kit’s public help article{" "}
            <a
              className="text-coral underline-offset-2 hover:underline"
              href="https://help.kit.com/en/articles/2502489-how-to-export-subscribers-in-kit"
              rel="noopener noreferrer"
            >
              How to export subscribers in Kit
            </a>
            .
          </p>
        </>
      ) : null}

      <h2 className="mt-10 text-xl font-semibold">Import into SendFable</h2>
      <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-ink/80">
        <li>
          {params.slug === "kit" && migrateProvider ? (
            <>
              Start from{" "}
              <Link className="text-coral hover:underline" href={signupHref}>
                {signupLabel}
              </Link>
              . After signup, SendFable opens{" "}
              <Link className="text-coral hover:underline" href={contactsMigratePath(migrateProvider)}>
                CSV import with the Kit column preset
              </Link>
              . If you already have an account, open that importer directly, then verify a sender.
            </>
          ) : (
            "Create your SendFable account and verify a sender."
          )}
        </li>
        <li>Open Contacts → Import and map CSV columns.</li>
        <li>Preview rows; exclude unsubscribed/complained recipients from the active file.</li>
        <li>Send a small test campaign before a full send.</li>
      </ol>

      <p className="mt-6 text-sm">
        <Link className="text-coral hover:underline" href={`/compare/${c.slug}`}>
          SendFable vs {c.name}
        </Link>
        {" · "}
        <Link className="text-coral hover:underline" href="/email-marketing-pricing-comparison">
          Pricing comparison
        </Link>
        {" · "}
        <Link className="text-coral hover:underline" href={signupHref}>
          {signupLabel}
        </Link>
      </p>

      <div className="mt-10">
        <Faq items={faqs} />
      </div>
      <MarketingCta
        title={`Ready to leave ${c.name}?`}
        body="Start free, import your cleaned CSV with column mapping, and send a test. SendFable does not sync live from other tools — CSV import only."
        primaryHref={signupHref}
        primaryLabel={signupLabel}
        secondaryHref={`/compare/${c.slug}`}
        secondaryLabel={`SendFable vs ${c.name}`}
      />
    </div>
  );
}
