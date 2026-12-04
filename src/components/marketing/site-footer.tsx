import Link from "next/link";
import { Logo } from "@/components/logo";
import { UtmLink } from "@/components/marketing/utm-link";

const COLUMNS: { title: string; links: { href: string; label: string }[] }[] = [
  {
    title: "Product",
    links: [
      { href: "/features", label: "Features" },
      { href: "/features#campaigns", label: "Email campaigns" },
      { href: "/sms", label: "Text messaging" },
      { href: "/automated-email-marketing", label: "Scribe" },
      { href: "/features#audience", label: "Audience" },
      { href: "/features#forms", label: "Signup tools" },
      { href: "/deliverability", label: "Deliverability" },
      { href: "/pricing", label: "Pricing" },
    ],
  },
  {
    title: "Solutions",
    links: [
      { href: "/solutions", label: "All industries" },
      { href: "/solutions/restaurants", label: "Restaurants" },
      { href: "/solutions/breweries", label: "Breweries" },
      { href: "/solutions/real-estate", label: "Real estate" },
      { href: "/solutions/retail", label: "Retail" },
      { href: "/solutions/nonprofits", label: "Nonprofits" },
      { href: "/solutions/local-events", label: "Local events" },
      { href: "/solutions/contractors", label: "Contractors" },
      { href: "/solutions/salons", label: "Salons" },
    ],
  },
  {
    title: "Templates",
    links: [
      { href: "/templates", label: "Template gallery" },
      { href: "/features#builder", label: "Email builder" },
    ],
  },
  {
    title: "Compare",
    links: [
      { href: "/compare", label: "All comparisons" },
      { href: "/email-marketing-pricing-comparison", label: "Pricing comparison" },
      { href: "/compare/mailchimp", label: "vs Mailchimp" },
      { href: "/mailchimp-alternative", label: "Mailchimp alternative" },
      { href: "/mailerlite-alternative", label: "MailerLite alternative" },
      { href: "/constant-contact-alternative", label: "Constant Contact alternative" },
      { href: "/compare/mailerlite", label: "vs MailerLite" },
      { href: "/best-email-marketing-software", label: "Best by use case" },
    ],
  },
  {
    title: "Resources",
    links: [
      { href: "/tools", label: "Free tools" },
      { href: "/tools/email-pricing-calculator", label: "Email pricing calculator" },
      { href: "/tools/subject-line-tester", label: "Subject line tester" },
      { href: "/tools/spam-word-checker", label: "Spam word checker" },
      { href: "/tools/send-time-planner", label: "Send time planner" },
      { href: "/faq", label: "FAQ" },
      { href: "/guides", label: "Guides" },
      { href: "/how-sendfable-works", label: "How it works" },
      { href: "/email-marketing-guide", label: "Email marketing guide" },
      { href: "/migrate/mailchimp", label: "Mailchimp migration" },
      { href: "/partners", label: "Partners" },
      { href: "/changelog", label: "Changelog" },
    ],
  },
  {
    title: "Company",
    links: [
      { href: "/about", label: "About" },
      { href: "/security", label: "Security" },
      { href: "/status", label: "Status" },
      { href: "/integrations", label: "Integrations" },
      { href: "/contact", label: "Contact & support" },
      { href: "/login", label: "Log in" },
      { href: "/signup", label: "Start writing free" },
    ],
  },
  {
    title: "Legal",
    links: [
      { href: "/terms", label: "Terms" },
      { href: "/privacy", label: "Privacy" },
      { href: "/cookies", label: "Cookies" },
      { href: "/acceptable-use", label: "Acceptable use" },
      { href: "/refund-policy", label: "Billing & refunds" },
      { href: "/contact", label: "Contact" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-ink/10 bg-parchment">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,2.4fr)]">
          <div>
            <Logo variant="wordmark" className="h-7 w-auto" />
            <p className="mt-4 max-w-xs font-display text-xl leading-snug text-ink">
              Every email tells your story.
            </p>
            <div className="mt-6 flex flex-wrap gap-3 text-sm">
              <Link
                href="/login"
                className="font-medium text-ink/70 underline-offset-2 hover:text-ink hover:underline"
              >
                Log in
              </Link>
              <span className="text-ink/30" aria-hidden>
                ·
              </span>
              <UtmLink
                href="/signup"
                className="font-medium text-coral underline-offset-2 hover:underline"
              >
                Start writing free
              </UtmLink>
            </div>
            {/* Social links intentionally omitted until official channels exist. */}
          </div>

          <div className="grid gap-8 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
            {COLUMNS.map((col) => (
              <div key={col.title}>
                <div className="text-sm font-semibold text-ink">{col.title}</div>
                <ul className="mt-3 space-y-2.5 text-sm text-ink/65">
                  {col.links.map((link) => (
                    <li key={link.href + link.label}>
                      {link.href === "/signup" ? (
                        <UtmLink
                          href={link.href}
                          className="transition hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral"
                        >
                          {link.label}
                        </UtmLink>
                      ) : (
                        <Link
                          href={link.href}
                          className="transition hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral"
                        >
                          {link.label}
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="border-t border-ink/10 bg-page">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-6 text-center text-xs text-ink/55 sm:flex-row sm:px-6 sm:text-left">
          <p>
            © {new Date().getFullYear()} sendfable. All rights reserved.
            {" · "}
            Built by{" "}
            <a
              href="https://iscreamstudio.com"
              className="underline decoration-ink/25 underline-offset-2 hover:text-ink/80"
              rel="noopener noreferrer"
              target="_blank"
            >
              iScream Studio
            </a>
          </p>
          <p className="font-medium text-ink/70">Every email tells your story.</p>
        </div>
      </div>
    </footer>
  );
}
