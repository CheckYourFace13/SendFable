import Link from "next/link";
import { Breadcrumbs } from "@/components/marketing/breadcrumbs";
import { JsonLd, marketingPageMeta, videoObjectJsonLd } from "@/components/marketing/json-ld";
import { YoutubeEmbed } from "@/components/marketing/youtube-embed";
import { OFFICIAL_VIDEOS } from "@/data/official-videos";

export const metadata = marketingPageMeta({
  title: "Free email marketing tools",
  description:
    "Free tools for better email marketing. Check a subject line, spot risky copy, plan a send window, and compare what email software costs. No account required.",
  path: "/tools",
});

const TOOLS = [
  {
    href: "/tools/email-pricing-calculator",
    title: "Email pricing calculator",
    body: "Pick a list size and see which SendFable plan covers it, using the prices on the pricing page. Other tools appear only where a dated public snapshot exists. If a vendor's price depends on a calculator or a promotion, the row says so instead of inventing a savings number.",
    cta: "Compare costs",
  },
  {
    href: "/tools/subject-line-tester",
    title: "Subject line tester",
    body: "The line starts at 100. Length, vague labels, extra punctuation, shouting, and pressure phrases take points off. You get Clear, Usable, or Needs a rewrite. It is a checklist in the browser, not a guess at who will open the email.",
    cta: "Check a subject",
  },
  {
    href: "/tools/spam-word-checker",
    title: "Spam word checker",
    body: "Paste a subject and a body. A short list of pressure phrases, all-caps blocks, piles of exclamation marks, and crowded links comes back with a reason. A hit is a rewrite cue. It is not a spam verdict, and a clean result does not promise the inbox.",
    cta: "Check the copy",
  },
  {
    href: "/tools/send-time-planner",
    title: "Send time planner",
    body: "Choose the audience, a weekday or weekend preference, a timezone, and an industry. You get two windows to test, written as local times in the zone you picked. The planner does not store the form and does not claim a best hour.",
    cta: "Plan a window",
  },
] as const;

export default function ToolsHubPage() {
  const toolsVideo = OFFICIAL_VIDEOS["free-tools"];
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <JsonLd
        data={videoObjectJsonLd({
          name: toolsVideo.title,
          description: toolsVideo.description,
          youtubeId: toolsVideo.youtubeId,
          watchUrl: toolsVideo.watchUrl,
          pagePath: "/tools",
          uploadDate: toolsVideo.uploadDate,
        })}
      />
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Tools", href: "/tools", current: true },
        ]}
      />
      <h1 className="font-display text-4xl font-bold tracking-tight text-ink">
        Free tools for better email marketing
      </h1>
      <p className="mt-4 text-lg text-ink/75">
        Check a subject line. Spot risky copy. Plan a send window. Compare what email software
        costs. No account required.
      </p>
      <section className="mt-10">
        <h2 className="text-2xl font-semibold text-ink">Try SendFable&apos;s free tools</h2>
        <p className="mt-2 text-sm text-ink/70">
          A quick look at the free tools. The full product still needs an account to send.
        </p>
        <div className="mt-6">
          <YoutubeEmbed videoId="free-tools" />
        </div>
      </section>
      <ul className="mt-10 space-y-4">
        {TOOLS.map((tool) => (
          <li key={tool.href} className="rounded-2xl border border-ink/10 bg-white p-6">
            <h2 className="text-xl font-semibold text-ink">{tool.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink/70">{tool.body}</p>
            <p className="mt-4 flex flex-wrap gap-4 text-sm">
              <Link href={tool.href} className="font-semibold text-coral hover:underline">
                {tool.cta}
              </Link>
              <Link href="/signup" className="font-semibold text-ink hover:underline">
                Start free
              </Link>
            </p>
          </li>
        ))}
      </ul>

      <section className="mt-12 space-y-4 text-sm leading-relaxed text-slate-700">
        <h2 className="text-xl font-semibold text-ink">How to use them</h2>
        <p>
          Run the subject line tester first, then the spam word checker on the body you actually
          plan to send. Use the send time planner when you have two possible hours and need a pair
          of windows to test, not a single &quot;best&quot; time. Open the pricing calculator when
          the question is what the list will cost, and follow it to the{" "}
          <Link href="/email-marketing-pricing-comparison" className="text-coral hover:underline">
            pricing comparison
          </Link>{" "}
          if you want the dated table and the sources.
        </p>
        <p>
          Each tool runs in your browser. The subject, the body, and the planner form are not saved
          on this site. Start free only after you have a result you want to use in a campaign.
          Sending still requires an account, a verified From address, and a list of people who asked
          to hear from you.
        </p>
        <h2 className="text-xl font-semibold text-ink">What they will not do</h2>
        <p>
          None of these tools predict opens, promise the inbox, or quote a competitor price that we
          could not read on that company&apos;s own page. A high subject score and a clean spam
          check can still sit on a bought list and fail. Authentication and permission are covered
          on the{" "}
          <Link href="/deliverability" className="text-coral hover:underline">
            deliverability
          </Link>{" "}
          page, including{" "}
          <Link href="/guides/spf-dkim-dmarc-explained" className="text-coral hover:underline">
            SPF, DKIM, and DMARC
          </Link>
          .
        </p>
        <p>
          The pricing calculator uses SendFable&apos;s published plans for our column. Other columns
          stay blank or say &quot;varies&quot; when the public page does not give one monthly number
          for that list size. Confirm those figures on the vendor&apos;s site before you buy.
        </p>
      </section>
    </div>
  );
}
