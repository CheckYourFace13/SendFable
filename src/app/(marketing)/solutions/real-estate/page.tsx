import Link from "next/link";
import { marketingPageMeta } from "@/components/marketing/json-ld";
import { SolutionPage } from "@/components/marketing/solution-page";
import { PLANS } from "@/lib/plans";

export const metadata = marketingPageMeta({
  title: "Email marketing for real estate agents",
  description:
    "SendFable for real estate: listing alerts, open houses, and market notes with professional From addresses and simple segments.",
  path: "/solutions/real-estate",
});

export default function RealEstateSolutionPage() {
  return (
    <SolutionPage
      industry="Real estate"
      path="/solutions/real-estate"
      title="Email marketing for real estate"
      intro="Stay useful between transactions. SendFable helps agents and small teams send listing alerts and market notes without enterprise CRM pricing."
      challenges={[
        {
          title: "Sphere fatigue",
          body: "Monthly value beats daily noise. Share one insight or one listing cluster, not every MLS change.",
        },
        {
          title: "Personal branding vs spam filters",
          body: "Authenticate a custom domain when you can. If you start on Gmail, understand From-rewrite so mail still authenticates.",
        },
        {
          title: "Mixed buyer and seller interests",
          body: "Tag contacts by neighborhood or intent so a condo open house does not hit your seller segment.",
        },
      ]}
      plays={[
        "Just-listed and just-sold notes with one property focus",
        "Open-house invites with time, parking, and one link",
        "A quarterly market note for people who asked to stay on the list",
        "A past-client check-in. A referral ask is optional, and it should not be the whole email.",
      ]}
      details={
        <div className="mt-14 space-y-10 text-sm leading-relaxed text-slate-700">
          <section className="space-y-3">
            <h2 className="text-2xl font-semibold text-ink">What this page is for</h2>
            <p>
              An agent or a property manager already has a CRM, a transaction tool, or a
              spreadsheet. SendFable does not replace that. It sends the email: a listing note, an
              open-house invite, a market update, or a note to past clients. You keep the deal
              files where they are. You import the people who asked to hear from you, write the
              campaign, and send it when you are ready.
            </p>
            <p>
              There is no MLS connection and no automatic listing feed. If a new property should go
              out, you write that email, or you start from the{" "}
              <Link href="/templates/platform-realtor-listing" className="text-coral hover:underline">
                realtor new listing template
              </Link>
              . The template is a short note with a subject such as &quot;Just listed nearby&quot;
              and a button labeled &quot;See the listing&quot;. You replace the sample sentence with
              the address, the price, and the one fact a reader needs.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-2xl font-semibold text-ink">Campaigns agents actually send</h2>
            <p>
              <strong>Listing alerts.</strong> One property, one neighborhood, one next step. Tag
              the list by area so a downtown condo does not land on people who asked about houses
              in another town. The listing template is the starting point. Scribe can draft from a
              page you choose, in your look, and nothing sends until you choose Send now or schedule
              it. It does not watch the MLS for you.
            </p>
            <p>
              <strong>Open house invites.</strong> Use the{" "}
              <Link href="/templates/platform-event-invite" className="text-coral hover:underline">
                event invitation template
              </Link>{" "}
              when the email is a time and a place. Put the date, the hours, parking, and one link
              in the body. The sample button says RSVP. Change it if you would rather send people
              to the listing page.
            </p>
            <p>
              <strong>Just sold and market notes.</strong> A just-sold note is still one property,
              not a dump of every closing. A market update is a short quarterly email: what changed
              in the area you actually work, and what a reader might do next. The{" "}
              <Link href="/templates/platform-newsletter" className="text-coral hover:underline">
                monthly newsletter template
              </Link>{" "}
              is a plain update with room for three short points. It is not a market-statistics
              product. You type the numbers you are willing to stand behind.
            </p>
            <p>
              <strong>Past clients.</strong> A check-in on a home anniversary works when the person
              expects mail from you. Keep the referral ask out of the subject, and out of the first
              sentence, unless they asked how to refer you. Tags are enough to keep past clients
              off the open-house blast for a listing they would not care about.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-2xl font-semibold text-ink">
              Deliverability for transaction and listing email
            </h2>
            <p>
              Listing mail fails for the same reasons other mail fails: the list did not ask, the
              From address is not authenticated, or the message looks like a blast to strangers.
              SendFable delivers through managed Amazon SES. You do not open an AWS account or paste
              SMTP keys. You still have to verify the address you send as, and you still have to
              mail people who expect it.
            </p>
            <p>
              The plain-language walkthrough is{" "}
              <Link href="/guides/spf-dkim-dmarc-explained" className="text-coral hover:underline">
                SPF, DKIM, and DMARC explained
              </Link>
              . The short version, and what to do on SendFable:
            </p>
            <ol className="list-decimal space-y-2 pl-5">
              <li>
                Verify the From address clients already know. That is step one in the{" "}
                <Link href="/deliverability" className="text-coral hover:underline">
                  deliverability checklist
                </Link>
                , and it is the first thing you do with a sender after you start an account.
              </li>
              <li>
                SPF is the DNS record that lists which servers may send for your domain. DKIM is
                the signature on each message. DMARC is the policy for what receivers should do
                when those checks fail. The guide above says what each one is. You do not edit those
                records to send the first campaign from a verified address.
              </li>
              <li>
                Gmail publishes a strict DMARC policy. Mail that claims to be from a Gmail address
                but leaves SendFable&apos;s servers would fail that check. SendFable sends those
                messages from an authenticated platform domain, keeps your display name, and sets
                Reply-To to your real address so replies still reach you.
              </li>
              <li>
                On Growth and above you can authenticate your own domain and send with that From
                address aligned. Growth is ${PLANS.GROWTH.monthlyPrice}/mo and covers{" "}
                {PLANS.GROWTH.contactCap.toLocaleString()} contacts. Domain authentication is not on
                the Free or Starter plans.
              </li>
              <li>
                Put your mailing address in workspace settings. Commercial email needs it in the
                footer. Unsubscribe is added when the campaign needs it, and a person who opts out
                is suppressed for later campaigns from that workspace.
              </li>
            </ol>
            <p>
              None of that guarantees the inbox. A clean domain still loses if the list was scraped
              from a county site or bought from a lead vendor.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-2xl font-semibold text-ink">Consent for buyer and tenant lists</h2>
            <p>
              A buyer list and a tenant list are only usable here if those people asked you to email
              them. A name on a contract, a portal login, or a public record is not the same thing
              as permission to receive marketing. SendFable&apos;s acceptable use does not allow
              purchased, rented, or scraped lists.
            </p>
            <p>
              Practical ways to collect a yes: a hosted signup form on your site (the form can
              require a confirmed opt-in), a checkbox at an open house that names what you will
              send, or a CSV of people who already opted in somewhere you can document. When you
              import, drop anyone who unsubscribed or bounced at the previous tool. Tags such as
              buyer, seller, tenant, and past client keep those groups apart. A segment is a saved
              view of those tags, so the tenant note does not go to buyers.
            </p>
            <p>
              Property managers should be especially plain with tenants. A maintenance notice they
              expect is different from a monthly marketing email about other buildings. If they did
              not agree to the marketing list, do not add them to it. SendFable will not sort that
              legal question for you. It will suppress people who unsubscribe.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-2xl font-semibold text-ink">Plans that fit a small book of business</h2>
            <p>
              Free includes {PLANS.FREE.contactCap.toLocaleString()} contacts and{" "}
              {PLANS.FREE.emailsPerMonth.toLocaleString()} emails a month, with a SendFable footer.
              Starter is ${PLANS.STARTER.monthlyPrice}/mo for {PLANS.STARTER.contactCap.toLocaleString()}{" "}
              contacts and {PLANS.STARTER.emailsPerMonth.toLocaleString()} emails a month. Growth is
              ${PLANS.GROWTH.monthlyPrice}/mo for {PLANS.GROWTH.contactCap.toLocaleString()} contacts,
              and that is the plan that adds custom-domain authentication. Pro adds more seats when
              a small team shares one workspace. The full table is on{" "}
              <Link href="/pricing" className="text-coral hover:underline">
                pricing
              </Link>
              . No credit card is required to start on Free.
            </p>
            <p>
              See the three templates together in the{" "}
              <Link href="/templates" className="text-coral hover:underline">
                template gallery
              </Link>
              : the listing note, the open-house invite, and the market update. Then start a
              campaign from the one that matches the email you are about to send.
            </p>
          </section>
        </div>
      }
      faqs={[
        {
          q: "Is this a full CRM?",
          a: "No. SendFable is email marketing. Keep your CRM or transaction tool, and bring people over with a CSV or a signup form when they have asked for email.",
        },
        {
          q: "Can my team share a workspace?",
          a: "Pro plans include multiple seats. Smaller teams can share a login carefully or upgrade when they need separate seats.",
        },
        {
          q: "Are purchased lead lists allowed?",
          a: "No. Only mail people who expect to hear from you. A public record, a portal export, or a bought buyer list is not permission.",
        },
        {
          q: "Does SendFable pull listings from the MLS?",
          a: "No. You write the listing email, or you start from the realtor new listing template and fill in the property yourself. Scribe can draft from a page you choose, and it waits until you send or schedule.",
        },
        {
          q: "Can I send listing mail from Gmail?",
          a: "You can verify a Gmail address. Because Gmail's DMARC is strict, SendFable sends from an authenticated platform domain and sets Reply-To to you. A custom domain on Growth or above can send without that rewrite.",
        },
      ]}
    />
  );
}
