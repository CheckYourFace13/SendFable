import Link from "next/link";
import { Breadcrumbs } from "@/components/marketing/breadcrumbs";
import { Faq } from "@/components/marketing/faq";
import { MarketingCta } from "@/components/marketing/marketing-cta";
import { SendTimePlanner } from "@/components/marketing/send-time-planner";
import { JsonLd, marketingPageMeta, webApplicationJsonLd } from "@/components/marketing/json-ld";

export const metadata = marketingPageMeta({
  title: "Send time planner",
  description:
    "Pick a few reasonable email send windows for your audience and timezone. A starting point to test, not a guaranteed best time. No account required.",
  path: "/tools/send-time-planner",
});

const FAQS = [
  {
    q: "Is the first window the best time to send?",
    a: "No. The planner always returns two windows and tells you to send a similar email in each, then keep the one your list answers. The disclaimer on the result says these are starting windows, not a best time.",
  },
  {
    q: "Does it convert the clock for me?",
    a: "No. You pick a timezone, and the note says the times are local to that zone. It does not shift a Chicago window into London, and it does not store what you entered.",
  },
  {
    q: "Why do restaurants get different windows than offices?",
    a: "The restaurant choice is fixed: Thursday to Saturday, 3:00 to 5:00pm, and Tuesday to Wednesday, 10:30 to 11:30am. A business audience, or the professional industry, gets Tuesday to Thursday morning and early afternoon instead. Those rules are in the planner. They are not learned from your opens.",
  },
  {
    q: "What if I pick a business audience and weekends?",
    a: "The first-test line changes. It tells you to try a Tuesday or Wednesday morning before you rely on Saturday, and to treat weekend mail as the comparison.",
  },
  {
    q: "Do I need an account to use it?",
    a: "No. The planner runs in the browser. Start free when you want to schedule a real campaign in the window you chose.",
  },
];

export default function SendTimePlannerPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <JsonLd
        data={webApplicationJsonLd({
          name: "Send time planner",
          path: "/tools/send-time-planner",
          description:
            "A free planner that suggests two email send windows from the audience, industry, and timezone you pick. It does not guarantee a best time.",
        })}
      />
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Tools", href: "/tools" },
          { label: "Send time planner", href: "/tools/send-time-planner", current: true },
        ]}
      />
      <h1 className="font-display text-4xl font-bold tracking-tight text-ink">Send time planner</h1>
      <p className="mt-4 text-lg text-ink/75">
        Get two windows worth testing. Your list&apos;s opens and clicks matter more than a general
        rule.
      </p>
      <p className="mt-3 text-sm">
        <Link href="/tools" className="font-medium text-coral hover:underline">
          All free tools
        </Link>
      </p>
      <div className="mt-8">
        <SendTimePlanner />
      </div>

      <section className="mt-10 space-y-4 text-sm leading-relaxed text-slate-700">
        <h2 className="text-xl font-semibold text-ink">What the planner decides</h2>
        <p>
          You choose an audience (people or businesses), a weekday or weekend preference, a
          timezone, and an industry. The planner picks two windows from those choices. It does not
          read your past campaigns, and SendFable does not use this page to learn a best time for
          your account.
        </p>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            Restaurant: Thursday to Saturday, 3:00 to 5:00pm, and Tuesday to Wednesday, 10:30 to
            11:30am. The reasons are dinner decisions before the rush, and a second window for lunch
            specials.
          </li>
          <li>
            Retail: Thursday to Saturday, 4:00 to 6:00pm, and Tuesday, 10:00 to 11:30am.
          </li>
          <li>
            Local events: the day before, 4:00 to 6:00pm, and a midweek morning for the first
            announcement.
          </li>
          <li>
            A business audience, or the professional industry: Tuesday to Thursday, 9:30 to 11:00am,
            plus an early afternoon window. If you also asked for weekends, Saturday morning is the
            second window, and the first test tells you to try a weekday before you rely on it.
          </li>
          <li>
            Nonprofit: Tuesday to Thursday, 10:00am to 12:00pm, and 5:30 to 7:00pm.
          </li>
          <li>
            Everyone else, on a weekend preference: Saturday 9:00 to 11:00am and Sunday 4:00 to
            6:00pm. On weekdays: Tuesday to Thursday, 10:00 to 11:30am and 4:00 to 6:00pm.
          </li>
        </ul>
        <h2 className="text-xl font-semibold text-ink">How to read the result</h2>
        <p>
          You get two windows, a first-test sentence, a timezone note, and a disclaimer. The
          timezone note names the zone you picked and says the planner does not convert clocks or
          store the form. The disclaimer says to send the same kind of email in both windows and
          keep the one people answer. Treat the first window as the one to try next, not as a
          winner.
        </p>
        <h2 className="text-xl font-semibold text-ink">Worked example: a restaurant list</h2>
        <p>
          Choose people (not businesses), weekdays, America/Chicago, and Restaurant. The first
          window is Thursday to Saturday, 3:00 to 5:00pm, because people are deciding dinner before
          the rush. The second is Tuesday to Wednesday, 10:30 to 11:30am, for lunch specials and
          office orders. The first-test line tells you to send the next real email in the afternoon
          window, then repeat a similar email in the morning window, and keep the one the list
          answers. The timezone note says the times are local to America/Chicago.
        </p>
        <h2 className="text-xl font-semibold text-ink">Worked example: an office list</h2>
        <p>
          Choose businesses, weekdays, America/New_York, and Professional. Both windows land on
          Tuesday to Thursday: 9:30 to 11:00am, then 1:30 to 3:00pm. The reasons are that Monday
          morning is already full, and the afternoon sits after the meeting block. If you switch the
          week preference to weekends, the second window becomes Saturday morning and the first-test
          line warns you to try a Tuesday or Wednesday morning before you rely on Saturday.
        </p>
        <h2 className="text-xl font-semibold text-ink">What to do with the result</h2>
        <p>
          Pick the first window for the next real email, and the second window for a later email of
          the same kind. Compare opens and clicks in your account after both have gone out. Do not
          change the offer, the subject, and the hour all at once, or you will not know which change
          mattered. When you are ready to schedule, start a free account. The planner itself does
          not ask you to sign up.
        </p>
        <h2 className="text-xl font-semibold text-ink">Limits</h2>
        <p>
          There is no industry for real estate, salons, or contractors. Those lists use the general
          windows unless you choose a business audience, which follows the professional rules. The
          planner also cannot see holidays, your store&apos;s actual rush, or a timezone it failed
          to read from the browser (it falls back to UTC until you pick one). Pair a send window
          with a subject you have already run through the{" "}
          <Link href="/tools/subject-line-tester" className="text-coral hover:underline">
            subject line tester
          </Link>
          .
        </p>
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-semibold text-ink">Questions people ask</h2>
        <div className="mt-4">
          <Faq items={FAQS} />
        </div>
      </section>

      <MarketingCta
        title="Schedule the send when the window is chosen."
        body="Start free. The planner stays usable without an account."
        primaryLabel="Start free"
        secondaryHref="/tools"
        secondaryLabel="All tools"
      />
    </div>
  );
}
