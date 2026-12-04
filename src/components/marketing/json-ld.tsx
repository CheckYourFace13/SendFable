import { appUrl } from "@/lib/utils";
import type { Metadata } from "next";
import { SENDFABLE_FACTS } from "@/data/sendfable-facts";
import { PLANS } from "@/lib/plans";

type JsonLdValue = Record<string, unknown> | Record<string, unknown>[];

export function JsonLd({ data }: { data: JsonLdValue }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}

const DEFAULT_OG_IMAGE = {
  url: "/brand/sendfable-social-card.jpg",
  width: 1200,
  height: 630,
  alt: "SendFable — Simple email marketing for small businesses. Start free.",
} as const;

/** Per-page metadata with canonical + OG — use on all public marketing pages. */
export function marketingPageMeta(opts: {
  title: string;
  description: string;
  path: string;
  /** Optional absolute or site-relative image path (defaults to social card JPG). */
  image?: string;
  noIndex?: boolean;
}): Metadata {
  const url = appUrl(opts.path);
  const image = opts.image
    ? { ...DEFAULT_OG_IMAGE, url: opts.image }
    : DEFAULT_OG_IMAGE;
  // Avoid "SendFable … · SendFable" when the page title already names the brand
  // (root layout template is "%s · SendFable").
  const title = /sendfable/i.test(opts.title)
    ? { absolute: opts.title }
    : opts.title;
  return {
    title,
    description: opts.description,
    alternates: { canonical: url },
    ...(opts.noIndex ? { robots: { index: false, follow: false } } : {}),
    openGraph: {
      title: opts.title,
      description: opts.description,
      url,
      type: "website",
      siteName: "SendFable",
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title: opts.title,
      description: opts.description,
      images: [image.url],
    },
  };
}

export function organizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "SendFable",
    url: appUrl("/"),
    logo: appUrl("/brand/sendfable-mark.svg"),
    description:
      "Simple email marketing for small businesses. Add people, create an email, send it — with Amazon SES delivery managed for you.",
    sameAs: [] as string[],
  };
}

export function websiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "SendFable",
    url: appUrl("/"),
    description:
      "Email marketing for small businesses: contacts, campaigns, templates, and deliverability — without Mailchimp complexity.",
    publisher: {
      "@type": "Organization",
      name: "SendFable",
      url: appUrl("/"),
    },
  };
}

export function softwareApplicationJsonLd() {
  const planOffers = (["FREE", "STARTER", "GROWTH", "PRO", "PRO_PLUS"] as const).map((key) => {
    const plan = PLANS[key];
    return {
      "@type": "Offer" as const,
      name: plan.name,
      price: String(plan.monthlyPrice),
      priceCurrency: "USD",
      url: appUrl("/pricing"),
    };
  });
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: SENDFABLE_FACTS.productName,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    url: appUrl("/"),
    description: SENDFABLE_FACTS.positioning,
    offers: planOffers,
  };
}

/** WebApplication for a free in-browser tool page. */
export function webApplicationJsonLd(opts: {
  name: string;
  path: string;
  description?: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: opts.name,
    url: appUrl(opts.path),
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    isAccessibleForFree: true,
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
    ...(opts.description ? { description: opts.description } : {}),
    publisher: {
      "@type": "Organization",
      name: "SendFable",
      url: appUrl("/"),
    },
  };
}

export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: appUrl(item.path),
    })),
  };
}

export function articleJsonLd(opts: {
  title: string;
  description: string;
  path: string;
  datePublished?: string;
  dateModified?: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: opts.title,
    description: opts.description,
    url: appUrl(opts.path),
    mainEntityOfPage: appUrl(opts.path),
    datePublished: opts.datePublished ?? "2026-07-18",
    dateModified: opts.dateModified ?? opts.datePublished ?? "2026-07-23",
    author: {
      "@type": "Organization",
      name: "SendFable",
    },
    publisher: {
      "@type": "Organization",
      name: "SendFable",
      url: appUrl("/"),
      logo: {
        "@type": "ImageObject",
        url: appUrl("/brand/sendfable-mark.svg"),
      },
    },
  };
}

export function faqJsonLd(items: { q: string; a: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.a,
      },
    })),
  };
}

export function howToJsonLd(opts: {
  name: string;
  description: string;
  path: string;
  steps: { name: string; text: string }[];
}) {
  return {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: opts.name,
    description: opts.description,
    url: appUrl(opts.path),
    step: opts.steps.map((step, i) => ({
      "@type": "HowToStep",
      position: i + 1,
      name: step.name,
      text: step.text,
    })),
  };
}

export function definedTermSetJsonLd(
  terms: { name: string; description: string }[]
) {
  return {
    "@context": "https://schema.org",
    "@type": "DefinedTermSet",
    name: "Email deliverability terms",
    hasDefinedTerm: terms.map((t) => ({
      "@type": "DefinedTerm",
      name: t.name,
      description: t.description,
    })),
  };
}

/** VideoObject for a page that embeds one official video. Includes uploadDate only when known. */
export function videoObjectJsonLd(opts: {
  name: string;
  description: string;
  youtubeId: string;
  watchUrl: string;
  /** Page that embeds the video (canonical path). */
  pagePath: string;
  /** ISO-8601 from YouTube metadata — omit when unknown. */
  uploadDate?: string;
}) {
  const thumb = `https://i.ytimg.com/vi/${opts.youtubeId}/hqdefault.jpg`;
  return {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    name: opts.name,
    description: opts.description,
    thumbnailUrl: [thumb],
    contentUrl: opts.watchUrl,
    embedUrl: `https://www.youtube-nocookie.com/embed/${opts.youtubeId}`,
    url: appUrl(opts.pagePath),
    ...(opts.uploadDate ? { uploadDate: opts.uploadDate } : {}),
    publisher: {
      "@type": "Organization",
      name: "SendFable",
      url: appUrl("/"),
      logo: {
        "@type": "ImageObject",
        url: appUrl("/brand/sendfable-mark.svg"),
      },
    },
  };
}
