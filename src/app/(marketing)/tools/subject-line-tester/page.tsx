import Link from "next/link";
import { Breadcrumbs } from "@/components/marketing/breadcrumbs";
import { Faq } from "@/components/marketing/faq";
import { MarketingCta } from "@/components/marketing/marketing-cta";
import { SubjectLineTester } from "@/components/marketing/subject-line-tester";
import { JsonLd, marketingPageMeta, webApplicationJsonLd } from "@/components/marketing/json-ld";

export const metadata = marketingPageMeta({
  title: "Subject line tester",
  description:
    "Check an email subject for length, vague wording, extra punctuation, and shouting. A checklist score, not an open-rate prediction. No account required.",
  path: "/tools/subject-line-tester",
});

const FAQS = [
  {
    q: "Does a high score mean more people will open the email?",
    a: "No. The score starts at 100 and subtracts points for length, vague wording, extra punctuation, shouting, and pressure phrases. It never looks at your list, your history, or anyone else's open rate.",
  },
  {
    q: "What do Clear, Usable, and Needs a rewrite mean?",
    a: "Clear is 80 or above. Usable is 70 to 79. Anything under 70 is Needs a rewrite. Those cutoffs are in the checker, not a standard from an inbox provider.",
  },
  {
    q: "Will this get my email out of spam?",
    a: "No. A subject is one line. Filters also look at who you send to, whether they asked, authentication, and what people do with the message. Use the spam word checker for the body, and the deliverability guide for SPF, DKIM, and DMARC.",
  },
  {
    q: "Is the subject saved anywhere?",
    a: "No. The check runs in the browser. Closing the tab drops the line. You still need an account when you want to put it on a real campaign.",
  },
  {
    q: "Why did a short word like Newsletter score so badly?",
    a: "Lines that are only a label (newsletter, update, hello, checking in, and a few others) lose 40 points, and lines under 15 characters lose another 10. The checker asks you to name the offer, event, or change.",
  },
];

export default function SubjectLineTesterPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <JsonLd
        data={webApplicationJsonLd({
          name: "Subject line tester",
          path: "/tools/subject-line-tester",
          description:
            "A free in-browser checklist for email subject length, vague wording, punctuation, and shouting. It does not predict open rates.",
        })}
      />
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Tools", href: "/tools" },
          { label: "Subject line tester", href: "/tools/subject-line-tester", current: true },
        ]}
      />
      <h1 className="font-display text-4xl font-bold tracking-tight text-ink">Subject line tester</h1>
      <p className="mt-4 text-lg text-ink/75">
        See whether the line is readable, specific, and calm. It will not tell you an open rate.
      </p>
      <p className="mt-3 text-sm">
        <Link href="/tools/spam-word-checker" className="font-medium text-coral hover:underline">
          Check the body too
        </Link>
      </p>
      <div className="mt-8">
        <SubjectLineTester />
      </div>

      <section className="mt-10 space-y-4 text-sm leading-relaxed text-slate-700">
        <h2 className="text-xl font-semibold text-ink">What the checker looks at</h2>
        <p>
          Every line starts at 100. The checker then looks at the text you typed and nothing else.
          It does not call a model, and it does not compare you with other SendFable customers.
        </p>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            Mostly capital letters (at least 8 letters, and more than 60 percent of them capitals)
            costs 20 points. A single shout word such as FREE, URGENT, WINNER, GUARANTEED, or ACT
            NOW costs 15 if the whole line is not already counted as shouting.
          </li>
          <li>More than one exclamation mark, or more than one question mark, costs 15.</li>
          <li>More than two emoji costs 10.</li>
          <li>
            Over 60 characters costs 15. The note says many phone inboxes show about 40 to 50
            characters before cutting the rest. That is a display limit, not a forecast.
          </li>
          <li>Under 15 characters costs 10, because the line has not named the offer or the change.</li>
          <li>
            A bare label such as Newsletter, Update, Hello, Checking in, or Monthly update costs 40.
          </li>
          <li>
            Pressure phrases (act now, limited time, click here, buy now, urgent, guaranteed, and
            similar) cost 15, plus 10 more for each extra hit, up to 20.
          </li>
        </ul>
        <p>
          A leftover personalization token such as {"{{first_name}}"} is mentioned, and it does not
          change the score. The note is that a missing name looks broken in the inbox.
        </p>
        <h2 className="text-xl font-semibold text-ink">How to read the result</h2>
        <p>
          80 and above is Clear. 70 to 79 is Usable. Under 70 is Needs a rewrite. If nothing was
          deducted, the note says the length and wording look plain enough to send, and that the
          checklist still does not predict results. When the line is vague, the checker also offers
          two fill-in patterns. Otherwise it may show a shorter or quieter version of what you typed,
          with the pressure phrases removed.
        </p>
        <h2 className="text-xl font-semibold text-ink">Worked example: a specific line</h2>
        <p>
          Paste <strong>Friday specials at the taproom</strong>. The checker returns 100 and Clear.
          The only note is that the length and wording look plain enough to send, and that this is
          not a prediction. There is no rewritten example, because nothing was deducted. That is the
          result to aim for: a concrete thing, on a specific day, in sentence case.
        </p>
        <h2 className="text-xl font-semibold text-ink">Worked example: a label</h2>
        <p>
          Paste <strong>Newsletter</strong>. The checker returns 50 and Needs a rewrite. Two notes
          fire: the line is very short, and it could be any email. The suggested patterns are
          &quot;This week&apos;s [offer] at [your business]&quot; and &quot;Saturday: [what changed],
          [what to do]&quot;. Replace the brackets with the real offer. A line like &quot;Open house
          Saturday, 1 to 3, at 18 Birch Street&quot; scores 100, because it names the event, the
          time, and the place.
        </p>
        <h2 className="text-xl font-semibold text-ink">What to do with the result</h2>
        <p>
          If the rating is Needs a rewrite, change the line before you build the campaign. If it is
          Clear, read it out loud once and then stop tuning it. The people on your list decide what
          gets opened. After you have a line you like, the button under the result opens signup so
          you can use it on a campaign. The tool itself does not require an account.
        </p>
        <h2 className="text-xl font-semibold text-ink">Limits</h2>
        <p>
          The list of pressure phrases and vague labels is short on purpose. A line can score Clear
          and still be a bad email if the offer is false, the list was bought, or the From address
          is not authenticated. Pair this with the{" "}
          <Link href="/tools/spam-word-checker" className="text-coral hover:underline">
            spam word checker
          </Link>{" "}
          for the body and the{" "}
          <Link href="/deliverability" className="text-coral hover:underline">
            deliverability checklist
          </Link>{" "}
          before a real send.
        </p>
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-semibold text-ink">Questions people ask</h2>
        <div className="mt-4">
          <Faq items={FAQS} />
        </div>
      </section>

      <MarketingCta
        title="Want help writing the whole campaign?"
        body="Start free with SendFable. Write the email, preview it, and send when you are ready."
        primaryLabel="Start free"
        secondaryHref="/tools"
        secondaryLabel="All tools"
      />
    </div>
  );
}
