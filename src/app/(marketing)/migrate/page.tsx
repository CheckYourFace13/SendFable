import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Breadcrumbs } from "@/components/marketing/breadcrumbs";
import { Faq } from "@/components/marketing/faq";
import { MarketingCta } from "@/components/marketing/marketing-cta";
import { marketingPageMeta, JsonLd, howToJsonLd } from "@/components/marketing/json-ld";
import { moveListCtaLabel, signupWithMigrateFrom } from "@/lib/migrate-from-intent";

export const metadata = marketingPageMeta({
  title: "Migrate to SendFable from Mailchimp and others",
  description:
    "Move your list from Mailchimp, Constant Contact, Brevo, MailerLite, Kit, or a CSV export. Practical migration steps without locking you into OAuth signup.",
  path: "/migrate",
});

const SOURCES = [
  {
    name: "Mailchimp",
    steps: [
      "Export your audience as CSV from Audience → All contacts → Export.",
      "Include tags or groups if you use them — map them to SendFable tags on import.",
      "Pause or cancel overlapping automations in Mailchimp before your first SendFable campaign.",
    ],
  },
  {
    name: "Constant Contact",
    steps: [
      "Export contacts from Contacts → Export.",
      "Bring consent status carefully — only import people who opted in to hear from you.",
      "Recreate key lists as tags or segments in SendFable.",
    ],
  },
  {
    name: "Brevo",
    steps: [
      "Export your contact list (CSV) from Contacts.",
      "Map email, name, and any custom attributes during SendFable CSV import.",
      "Re-verify sending domains or identities in SendFable before large campaigns.",
    ],
  },
  {
    name: "MailerLite",
    steps: [
      "Export subscribers from your group or account export tools.",
      "Import into SendFable and recreate groups as tags or segments.",
      "Use SendFable hosted signup tools if you rely on embed signups.",
    ],
  },
  {
    name: "Kit (ConvertKit)",
    steps: [
      "On Subscribers, filter Status to Confirmed subscriber, select all, then Export. Kit emails a CSV link that expires after five days.",
      "The file includes email, first name, status, and tags. SendFable’s Kit import maps those columns. Sequences, forms, and commerce stay in Kit.",
      "Start with the Kit move link so the importer uses the Kit column preset. Keep cancelled, bounced, and complained rows suppressed.",
    ],
  },
  {
    name: "Generic CSV",
    steps: [
      "Export email, first name, last name, and any columns you want as tags or fields.",
      "Use SendFable CSV import with column mapping — preview before confirming.",
      "Suppress known hard bounces and unsubscribes; never import purchased lists.",
    ],
  },
];

const CHECKLIST = [
  {
    name: "Export contacts",
    text: "Download a CSV of people who asked to hear from you. Keep the old account until a test send looks right.",
  },
  {
    name: "Map CSV fields",
    text: "Keep email, first name, and last name. Groups or tags can become SendFable tags when you import.",
  },
  {
    name: "Preserve unsubscribe and suppression lists",
    text: "Export unsubscribed, complained, and hard-bounced addresses separately. Do not import them as active contacts.",
  },
  {
    name: "Import contacts",
    text: "In SendFable, open Contacts and choose Import CSV. Map the columns, preview the rows, then confirm.",
  },
  {
    name: "Verify a sender",
    text: "Confirm the From address people already recognize before the first campaign.",
  },
  {
    name: "Check SPF, DKIM, and DMARC",
    text: "Authentication is on the domain. The deliverability page explains what those records do. SendFable does not guarantee the inbox.",
  },
  {
    name: "Start carefully with the imported audience",
    text: "Mail a small, recent slice first. Watch bounces and complaints before you write to the whole list.",
  },
  {
    name: "Create and send the first campaign",
    text: "Write one clear email, send a test to yourself, then send or schedule the real one.",
  },
] as const;

const FAQS = [
  {
    q: "Will SendFable import my full campaign history?",
    a: "No. Migration focuses on contacts (and tags you map). Rebuild important campaigns in the SendFable builder — often faster than fighting a brittle history import.",
  },
  {
    q: "Do I need to keep paying my old ESP during migration?",
    a: "Keep it until your list is imported, a test send looks right, and DNS/sender setup is verified. Then cancel on your timeline — we do not cancel other accounts for you.",
  },
  {
    q: "Can I bring a purchased list?",
    a: "No. Purchased, rented, or scraped lists violate our terms and can get your account terminated. Clean, consented lists only.",
  },
];

export default function MigratePage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
      <JsonLd
        data={howToJsonLd({
          name: "Migrate a contact list to SendFable",
          description: "Export, clean suppressions, import a CSV, verify a sender, and send a careful first campaign.",
          path: "/migrate",
          steps: CHECKLIST.map((step) => ({ name: step.name, text: step.text })),
        })}
      />
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Migrate", href: "/migrate", current: true },
        ]}
      />
      <h1 className="text-4xl font-bold tracking-tight">Migrate to SendFable</h1>
      <p className="mt-3 text-lg text-muted-foreground">
        Moving ESPs is mostly a careful CSV export, a clean import, and re-checking authentication.
        SendFable does not offer a one-click migrator.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Button asChild>
          <Link href="/contacts/migrate">Import CSV</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href={signupWithMigrateFrom("mailchimp")}>{moveListCtaLabel("mailchimp")}</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/migrate/mailchimp">Leave Mailchimp guide</Link>
        </Button>
      </div>
      <p className="mt-3 text-sm text-ink/60">
        Import CSV opens the real CSV importer (sign in if you already have an account). New accounts
        can start with a competitor-specific move CTA, then land on the matching CSV mapping preset.
        SendFable does not sync live from other tools.
      </p>

      <section className="mt-12">
        <h2 className="text-2xl font-bold tracking-tight">Migration checklist</h2>
        <ol className="mt-4 list-decimal space-y-3 pl-5 text-sm text-slate-700">
          {CHECKLIST.map((step) => (
            <li key={step.name}>
              <span className="font-medium text-ink">{step.name}.</span> {step.text}
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-14 space-y-8">
        {SOURCES.map((s) => (
          <div key={s.name} className="rounded-2xl border bg-white p-6">
            <h2 className="text-xl font-semibold">From {s.name}</h2>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-slate-700">
              {s.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            {s.name === "Mailchimp" && (
              <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                <Link href="/migrate/mailchimp" className="font-medium text-coral underline-offset-4 hover:underline">
                  Full Mailchimp walkthrough
                </Link>
                <Link href={signupWithMigrateFrom("mailchimp")} className="font-medium text-coral underline-offset-4 hover:underline">
                  {moveListCtaLabel("mailchimp")}
                </Link>
              </p>
            )}
            {s.name === "Constant Contact" && (
              <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                <Link href="/migrate/constant-contact" className="font-medium text-coral underline-offset-4 hover:underline">
                  Constant Contact migration guide
                </Link>
                <Link href={signupWithMigrateFrom("constant-contact")} className="font-medium text-coral underline-offset-4 hover:underline">
                  {moveListCtaLabel("constant-contact")}
                </Link>
              </p>
            )}
            {s.name === "Brevo" && (
              <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                <Link href="/migrate/brevo" className="font-medium text-coral underline-offset-4 hover:underline">
                  Brevo migration guide
                </Link>
                <Link href={signupWithMigrateFrom("brevo")} className="font-medium text-coral underline-offset-4 hover:underline">
                  {moveListCtaLabel("brevo")}
                </Link>
              </p>
            )}
            {s.name === "MailerLite" && (
              <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                <Link href="/migrate/mailerlite" className="font-medium text-coral underline-offset-4 hover:underline">
                  MailerLite migration guide
                </Link>
                <Link href={signupWithMigrateFrom("mailerlite")} className="font-medium text-coral underline-offset-4 hover:underline">
                  {moveListCtaLabel("mailerlite")}
                </Link>
              </p>
            )}
            {s.name === "Kit (ConvertKit)" && (
              <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                <Link href="/migrate/kit" className="font-medium text-coral underline-offset-4 hover:underline">
                  Kit migration guide
                </Link>
                <Link href="/compare/kit" className="font-medium text-coral underline-offset-4 hover:underline">
                  SendFable vs Kit
                </Link>
                <Link href={signupWithMigrateFrom("kit")} className="font-medium text-coral underline-offset-4 hover:underline">
                  {moveListCtaLabel("kit")}
                </Link>
              </p>
            )}
          </div>
        ))}
        <div className="rounded-2xl border bg-white p-6">
          <h2 className="text-xl font-semibold">More migration guides</h2>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-700">
            <li><Link className="text-coral hover:underline" href="/migrate/klaviyo">Klaviyo</Link></li>
            <li><Link className="text-coral hover:underline" href="/migrate/activecampaign">ActiveCampaign</Link></li>
            <li><Link className="text-coral hover:underline" href="/migrate/omnisend">Omnisend</Link></li>
            <li><Link className="text-coral hover:underline" href="/migrate/getresponse">GetResponse</Link></li>
            <li><Link className="text-coral hover:underline" href="/migrate/aweber">AWeber</Link></li>
            <li><Link className="text-coral hover:underline" href="/migrate/campaign-monitor">Campaign Monitor</Link></li>
            <li><Link className="text-coral hover:underline" href="/migrate/sender">Sender</Link></li>
            <li><Link className="text-coral hover:underline" href="/email-marketing-pricing-comparison">Pricing comparison hub</Link></li>
          </ul>
        </div>
      </section>

      <section className="mt-14">
        <h2 className="text-2xl font-bold tracking-tight">Migration FAQ</h2>
        <div className="mt-6">
          <Faq items={FAQS} />
        </div>
      </section>

      <MarketingCta
        title="Import when you are ready"
        body="Start free, map your CSV, verify a sender, and send a small test campaign before you cut over."
        secondaryHref="/pricing"
        secondaryLabel="See pricing"
      />
    </div>
  );
}
