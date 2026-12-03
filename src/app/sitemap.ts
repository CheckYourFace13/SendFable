import type { MetadataRoute } from "next";
import { appUrl } from "@/lib/utils";
import { listPublicCompetitors } from "@/data/competitors";
import {
  LIST_SIZE_PAGES,
  PRICING_MATRIX_VERIFIED,
  migrateSlugs,
  pairComparisons,
} from "@/data/competitors/pricing-matrix";
import { SENDFABLE_FACTS } from "@/data/sendfable-facts";
import { PLATFORM_TEMPLATES } from "@/lib/platform-templates";

/** Truthful lastmod only — never request/build/deploy time. */
function truthfulLastmod(path: string): Date | undefined {
  const facts = new Date(`${SENDFABLE_FACTS.lastUpdated}T00:00:00.000Z`);
  const matrix = new Date(`${PRICING_MATRIX_VERIFIED}T00:00:00.000Z`);
  if (
    path === "/pricing" ||
    path === "/email-marketing-cost" ||
    path.startsWith("/email-marketing-cost/") ||
    path === "/email-marketing-pricing-comparison" ||
    path === "/tools/email-pricing-calculator" ||
    path.startsWith("/compare/")
  ) {
    return matrix;
  }
  if (
    path === "/mailchimp-alternative" ||
    path === "/mailchimp-pricing-alternative" ||
    path === "/features" ||
    path === "/sms" ||
    path === "/automated-email-marketing"
  ) {
    return facts;
  }
  return undefined;
}

/** Avoid indefinitely serving a stale build-time sitemap snapshot. */
export const dynamic = "force-dynamic";
export const revalidate = 3600;

/** All public marketing/legal routes (excludes app, auth, and API). */
export const SITEMAP_PATHS = [
  "/",
  "/about",
  "/solutions",
  "/how-sendfable-works",
  "/pricing",
  "/sms",
  "/features",
  "/deliverability",
  "/templates",
  "/migrate",
  "/security",
  "/status",
  "/integrations",
  "/tools",
  "/tools/email-pricing-calculator",
  "/tools/subject-line-tester",
  "/tools/spam-word-checker",
  "/tools/send-time-planner",
  "/integrations/wordpress",
  "/integrations/wix",
  "/integrations/webflow",
  "/integrations/squarespace",
  "/email-marketing-guide",
  "/email-marketing-for-small-business",
  "/simple-email-marketing-software",
  "/best-email-marketing-software",
  "/resources",
  "/guides",
  "/faq",
  "/changelog",
  "/cheap-email-marketing",
  "/email-marketing-cost",
  "/email-marketing-pricing-comparison",
  "/email-newsletter-software",
  "/email-marketing-without-gmail",
  "/mailchimp-alternative",
  "/mailerlite-alternative",
  "/constant-contact-alternative",
  "/mailchimp-pricing-alternative",
  // Canonical guides only — redirected Mailchimp aliases stay in next.config, not here.
  "/guides/export-contacts-from-mailchimp",
  "/guides/import-mailchimp-contacts-to-sendfable",
  "/guides/how-often-to-email-customers",
  "/guides/build-email-list-without-buying",
  "/guides/spf-dkim-dmarc-explained",
  "/guides/can-spam-checklist-for-small-businesses",
  "/compare",
  "/automated-email-marketing",
  "/try/signup-tool",
  "/solutions/restaurants",
  "/solutions/breweries",
  "/solutions/real-estate",
  "/solutions/nonprofits",
  "/solutions/retail",
  "/solutions/contractors",
  "/solutions/salons",
  "/solutions/local-events",
  "/solutions/professional-services",
  "/migrate/mailchimp",
  "/partners",
  "/terms",
  "/privacy",
  "/cookies",
  "/acceptable-use",
  "/refund-policy",
  "/contact",
] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const comparePaths = listPublicCompetitors().map((c) => `/compare/${c.slug}`);
  const pairPaths = pairComparisons().map((p) => `/compare/${p.slug}`);
  const migratePaths = migrateSlugs()
    .filter((s) => s !== "mailchimp")
    .map((s) => `/migrate/${s}`);
  const costPaths = LIST_SIZE_PAGES.map((n) => `/email-marketing-cost/${n}-contacts`);
  const templatePaths = PLATFORM_TEMPLATES.map((t) => `/templates/${t.shareSlug}`);
  const paths = [
    ...SITEMAP_PATHS,
    ...comparePaths,
    ...pairPaths,
    ...migratePaths,
    ...costPaths,
    ...templatePaths,
  ];
  // Prefer omitting lastmod over fake request/build timestamps.
  return paths.map((path) => {
    const lastModified = truthfulLastmod(path);
    return {
      url: appUrl(path),
      ...(lastModified ? { lastModified } : {}),
      changeFrequency:
        path === "/"
          ? "weekly"
          : path === "/changelog"
            ? "weekly"
            : "monthly",
      priority:
        path === "/"
          ? 1
          : path === "/email-marketing-pricing-comparison"
            ? 0.85
            : path.startsWith("/solutions/") || path.startsWith("/compare/")
              ? 0.6
              : 0.7,
    };
  });
}
