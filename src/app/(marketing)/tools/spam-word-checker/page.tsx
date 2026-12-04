import Link from "next/link";
import { Breadcrumbs } from "@/components/marketing/breadcrumbs";
import { Faq } from "@/components/marketing/faq";
import { MarketingCta } from "@/components/marketing/marketing-cta";
import { SpamWordChecker } from "@/components/marketing/spam-word-checker";
import { JsonLd, marketingPageMeta, webApplicationJsonLd } from "@/components/marketing/json-ld";

export const metadata = marketingPageMeta({
  title: "Spam word checker",
  description:
    "Paste a subject and email body to spot pressure phrases, shouting, and crowded links. A word is not an automatic spam verdict. No account required.",
  path: "/tools/spam-word-checker",
});

const FAQS = [
  {
    q: "If a word is flagged, will the email go to spam?",
    a: "Not by itself. The checker is a short list of phrases and formatting smells. Inbox providers also look at authentication, complaints, bounces, and whether people asked for the mail.",
  },
  {
    q: "What does Load example actually flag?",
    a: "The built-in example subject is \"URGENT: Act now, limited time\" with extra exclamation marks. The body piles on winner, buy now, click here, risk-free, 100% free, dollar signs, \"this is not spam\", \"dear friend\", and three links in a short paragraph. You should see those phrase labels, plus a note about repeated exclamation marks and crowded links.",
  },
  {
    q: "A quiet note came back clean. Is it safe to send?",
    a: "Clean means none of the listed phrases or formatting rules matched. The result still says that a wanted email and a quiet list do more than clean wording, and it reminds you to authenticate the domain and mail only people who asked.",
  },
  {
    q: "Do you store what I paste?",
    a: "No. The check runs in the browser. The words are not sent to SendFable and are not saved.",
  },
  {
    q: "Should I delete every flagged word?",
    a: "Rewrite the ones that are doing the selling (act now, click here, guaranteed). A real end date is better than \"limited time\". One clear link is better than a stack of them. Then send only to people who opted in.",
  },
];

export default function SpamWordCheckerPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <JsonLd
        data={webApplicationJsonLd({
          name: "Spam word checker",
          path: "/tools/spam-word-checker",
          description:
            "A free in-browser checklist for pressure phrases, shouting, and crowded links in an email subject and body. A match is not a spam verdict.",
        })}
      />
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Tools", href: "/tools" },
          { label: "Spam word checker", href: "/tools/spam-word-checker", current: true },
        ]}
      />
      <h1 className="font-display text-4xl font-bold tracking-tight text-ink">Spam word checker</h1>
      <p className="mt-4 text-lg text-ink/75">
        Look for risky phrasing and messy formatting. Modern filtering uses more than a word list.
      </p>
      <p className="mt-3 text-sm">
        <Link href="/deliverability" className="font-medium text-coral hover:underline">
          Deliverability checklist
        </Link>
      </p>
      <div className="mt-8">
        <SpamWordChecker />
      </div>

      <section className="mt-10 space-y-4 text-sm leading-relaxed text-slate-700">
        <h2 className="text-xl font-semibold text-ink">What the checker looks at</h2>
        <p>
          Paste a subject, a body, or both. The checker scans the combined text for a fixed list of
          phrases, then looks at formatting. It does not score a percentage, and it does not claim
          the message will be blocked.
        </p>
        <p>The phrase list is: act now, limited time, click here, buy now, order now, 100% free, risk-free, winner, congratulations, guaranteed, urgent, make money, no obligation, once in a lifetime, three dollar signs in a row, &quot;this is not spam&quot;, and &quot;dear friend&quot;. Each hit shows a plain reason and a quieter alternative, such as &quot;see details&quot; instead of &quot;click here&quot;.</p>
        <p>
          Formatting is separate. If a subject or body has at least 12 letters and more than about
          half of them are capitals, that block is marked as shouting. More than two exclamation
          marks is a formatting smell. Three or more links in a short note (fewer than about 40
          words per link) is marked as crowded.
        </p>
        <h2 className="text-xl font-semibold text-ink">How to read the result</h2>
        <p>
          Phrases and formatting are listed with a reason, not a verdict. Suggestions repeat up to
          six replacements, then always add the same closer: authenticate the domain (SPF, DKIM,
          DMARC) and send only to people who asked. An empty box tells you to paste something. A
          clean box says there were no checklist hits, and that this still does not promise the
          inbox.
        </p>
        <h2 className="text-xl font-semibold text-ink">Worked example: the built-in loud note</h2>
        <p>
          Click <strong>Load example</strong>. The subject is &quot;URGENT: Act now&quot; with
          &quot;limited time&quot; and extra exclamation marks. The body congratulates a winner,
          says buy now and click here, stacks risk-free and 100% free, adds dollar signs, claims
          &quot;this is not spam&quot;, opens with &quot;dear friend&quot;, and ends with three
          links. The phrase list matches those labels (act now, limited time, click here, buy now,
          order now, 100% free, risk-free, winner, congratulations, guaranteed, urgent, make money,
          once in a lifetime, the dollar signs, this is not spam, and dear friend). Formatting
          reports the pile of exclamation marks and three links in a short body. The suggestions
          start with quieter swaps, such as &quot;today&quot; for &quot;act now&quot; and &quot;see
          details&quot; for &quot;click here&quot;.
        </p>
        <h2 className="text-xl font-semibold text-ink">Worked example: a plain hours note</h2>
        <p>
          Subject: <strong>This week&apos;s hours</strong>. Body: &quot;We are open Thursday through
          Saturday, 11 to 9. Reply if you want the menu.&quot; Phrases and formatting both come
          back empty. The first suggestion is that there were no checklist hits, and that a quiet
          list and a wanted email do more than clean wording. The second suggestion is still to
          authenticate the domain and mail only people who asked. A clean result is permission to
          stop hunting for magic words. It is not permission to mail a purchased list.
        </p>
        <h2 className="text-xl font-semibold text-ink">What to do with the result</h2>
        <p>
          Rewrite the flagged lines in your own words, keep one link that names the destination,
          and drop the apology that the message is &quot;not spam&quot;. Then send it only to
          people who opted in, with a real unsubscribe and your mailing address. Those last pieces
          are part of a SendFable campaign, not part of this checker. The button under the tool
          opens a free account when you are ready to build the email. You can run the checker
          without one.
        </p>
        <h2 className="text-xl font-semibold text-ink">Limits</h2>
        <p>
          A word the list does not know will not be flagged, including words that a filter might
          still dislike. The checker also cannot see your domain&apos;s DNS, your complaint rate, or
          whether the From address is verified. Read{" "}
          <Link href="/guides/spf-dkim-dmarc-explained" className="text-coral hover:underline">
            SPF, DKIM, and DMARC explained
          </Link>{" "}
          when you are ready to authenticate, and the{" "}
          <Link href="/tools/subject-line-tester" className="text-coral hover:underline">
            subject line tester
          </Link>{" "}
          if the subject is the weak part.
        </p>
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-semibold text-ink">Questions people ask</h2>
        <div className="mt-4">
          <Faq items={FAQS} />
        </div>
      </section>

      <MarketingCta
        title="Build and send with SendFable."
        body="Start free with SendFable. Authentication, a real unsubscribe, and a list of people who asked."
        primaryLabel="Start free"
        secondaryHref="/tools/subject-line-tester"
        secondaryLabel="Subject line tester"
      />
    </div>
  );
}
