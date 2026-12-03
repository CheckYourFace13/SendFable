import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/marketing/breadcrumbs";
import { Faq } from "@/components/marketing/faq";
import { MarketingCta } from "@/components/marketing/marketing-cta";
import { SmsPricingSection } from "@/components/marketing/sms-pricing";
import { Button } from "@/components/ui/button";
import { JsonLd, faqJsonLd, marketingPageMeta } from "@/components/marketing/json-ld";
import { isSmsCodeEnabled, isSmsPublicEnabled } from "@/lib/sms/flags";
import {
  SMS_ACTIVATION_FEE_CENTS,
  SMS_PLANS,
  formatCentsUsd,
  formatMicrosUsd,
} from "@/lib/sms/pricing";
import { SmsViewBeacon } from "@/components/marketing/sms-view-beacon";

export const dynamic = "force-dynamic";

const SMS_FAQS = [
  {
    q: "What is the activation fee?",
    a: `Text requires a one-time ${formatCentsUsd(SMS_ACTIVATION_FEE_CENTS)} activation fee before carrier registration and number provisioning. The fee and plan details are shown in billing before you pay.`,
  },
  {
    q: "How do STOP and HELP work?",
    a: "Only message people who opted in for SMS. STOP ends texts for that contact. HELP returns support instructions. Email-only accounts stay email-only until you add Text.",
  },
  {
    q: "What is an SMS segment?",
    a: `Carriers bill SMS in segments. Short messages usually use one segment. Longer messages may use more. Current outbound rates: Text Entry ${formatMicrosUsd(BigInt(SMS_PLANS.TEXT_ENTRY.outboundSegmentPriceMicros))}, Text Essentials ${formatMicrosUsd(BigInt(SMS_PLANS.TEXT_ESSENTIALS.outboundSegmentPriceMicros))}, Text Advantage ${formatMicrosUsd(BigInt(SMS_PLANS.TEXT_ADVANTAGE.outboundSegmentPriceMicros))} per outbound segment.`,
  },
];

export async function generateMetadata() {
  if (!isSmsCodeEnabled() || !isSmsPublicEnabled()) {
    return { title: "Text messaging", robots: { index: false, follow: false } };
  }
  return marketingPageMeta({
    title: "SMS and email marketing for small businesses · SendFable",
    description: `SendFable Text lets small businesses use SMS and email from the same contact list. Plans from ${formatCentsUsd(SMS_PLANS.TEXT_ENTRY.monthlyPriceCents)}/mo plus per-segment pricing. ${formatCentsUsd(SMS_ACTIVATION_FEE_CENTS)} activation.`,
    path: "/sms",
  });
}

export default function SmsProductPage() {
  if (!isSmsCodeEnabled() || !isSmsPublicEnabled()) notFound();

  return (
    <div className="editorial-bg">
      <SmsViewBeacon />
      <JsonLd data={faqJsonLd(SMS_FAQS)} />
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
        <Breadcrumbs
          items={[
            { label: "Home", href: "/" },
            { label: "Text messaging", href: "/sms", current: true },
          ]}
        />
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal">SendFable Text</p>
        <h1 className="mt-3 font-display text-display-lg text-ink text-balance">
          Text messaging for the same audience you already email
        </h1>
        <p className="mt-4 text-lg text-charcoal/80">
          SendFable Text lets small businesses use SMS and email marketing from the same contact
          system and list. One workspace, one campaign flow, and you choose Email, Text, or Both.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button asChild size="lg" className="bg-coral-solid text-white hover:bg-coral-hover">
            <Link href="/signup">Start free</Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href="/pricing">Add Text on pricing</Link>
          </Button>
        </div>
      </div>

      <section className="mx-auto max-w-3xl px-4 pb-12 sm:px-6">
        <h2 className="font-display text-2xl text-ink">What Text does</h2>
        <ul className="mt-4 list-disc space-y-2 pl-5 text-sm text-slate-700">
          <li>Dedicated business texting number after activation</li>
          <li>Campaigns that send Email, Text, or Both to the same audience</li>
          <li>Inbox for replies, with email notifications</li>
          <li>Tags and segments so you message the right people</li>
        </ul>

        <h2 className="mt-12 font-display text-2xl text-ink">Who it is useful for</h2>
        <p className="mt-3 text-sm text-slate-700">
          Local businesses that already collect customers on a website or in person and need a short
          reminder, offer, or update — restaurants, salons, retail, events, contractors — without a
          separate SMS-only stack.
        </p>

        <h2 className="mt-12 font-display text-2xl text-ink">Consent, STOP, and HELP</h2>
        <ul className="mt-4 list-disc space-y-2 pl-5 text-sm text-slate-700">
          <li>Only message people who opted in for SMS</li>
          <li>STOP ends texts; HELP returns support instructions</li>
          <li>Email-only accounts stay email-only until you add Text</li>
        </ul>

        <h2 className="mt-12 font-display text-2xl text-ink">Activation</h2>
        <p className="mt-3 text-sm text-slate-700">
          Text requires a one-time {formatCentsUsd(SMS_ACTIVATION_FEE_CENTS)} activation fee, then a
          monthly Text plan. Carrier registration and number provisioning happen after purchase —
          details are shown in billing before you pay. Current pricing:{" "}
          <Link href="/pricing" className="text-coral hover:underline">
            Pricing
          </Link>
          .
        </p>
        <p className="mt-3 text-sm text-slate-700">
          Per-segment outbound rates today: Text Entry{" "}
          {formatMicrosUsd(BigInt(SMS_PLANS.TEXT_ENTRY.outboundSegmentPriceMicros))}, Text Essentials{" "}
          {formatMicrosUsd(BigInt(SMS_PLANS.TEXT_ESSENTIALS.outboundSegmentPriceMicros))}, Text
          Advantage {formatMicrosUsd(BigInt(SMS_PLANS.TEXT_ADVANTAGE.outboundSegmentPriceMicros))}.
          Longer messages may use multiple segments.
        </p>

        <h2 className="mt-12 font-display text-2xl text-ink">Text FAQ</h2>
        <div className="mt-4">
          <Faq items={SMS_FAQS} />
        </div>
      </section>

      <SmsPricingSection />

      <div className="mx-auto max-w-3xl px-4 pb-16 sm:px-6">
        <p className="text-sm text-muted-foreground">
          See also{" "}
          <Link href="/terms" className="text-coral hover:underline">
            Terms
          </Link>
          ,{" "}
          <Link href="/privacy" className="text-coral hover:underline">
            Privacy
          </Link>
          , and{" "}
          <Link href="/acceptable-use" className="text-coral hover:underline">
            Acceptable use
          </Link>
          .
        </p>
        <MarketingCta
          title="Ready for Email, Text, or Both?"
          body="Start free on email. Add Text when you are ready — same contacts, same campaign flow."
          primaryHref="/signup"
          primaryLabel="Start free"
          secondaryHref="/pricing"
          secondaryLabel="See pricing"
        />
      </div>
    </div>
  );
}
