/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  images: {
    remotePatterns: [{ protocol: "https", hostname: "**" }],
    dangerouslyAllowSVG: true,
    contentDispositionType: "attachment",
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
  },
  experimental: {
    serverComponentsExternalPackages: ["bullmq", "ioredis", "bcryptjs"],
  },
  async redirects() {
    return [
      { source: "/favicon.ico", destination: "/icon.svg", permanent: false },
      // Compat aliases — canonical embed script remains /embed/form.js.
      { source: "/embed.js", destination: "/embed/form.js", permanent: true },
      // Docs hub for installs; do not invent a second /embeds page.
      { source: "/embeds", destination: "/integrations", permanent: true },
      // Content hub lives at /resources — do not 404 /blog.
      { source: "/blog", destination: "/resources", permanent: true },
      { source: "/blog/:path*", destination: "/resources", permanent: true },
      { source: "/refund", destination: "/refund-policy", permanent: true },
      // Consolidate overlapping industry intent onto /solutions/* (canonical).
      {
        source: "/email-marketing-for-restaurants",
        destination: "/solutions/restaurants",
        permanent: true,
      },
      {
        source: "/email-marketing-for-breweries",
        destination: "/solutions/breweries",
        permanent: true,
      },
      {
        source: "/email-marketing-for-retail",
        destination: "/solutions/retail",
        permanent: true,
      },
      {
        source: "/email-marketing-for-real-estate",
        destination: "/solutions/real-estate",
        permanent: true,
      },
      {
        source: "/email-marketing-for-nonprofits",
        destination: "/solutions/nonprofits",
        permanent: true,
      },
      {
        source: "/email-marketing-for-events",
        destination: "/solutions/local-events",
        permanent: true,
      },
      {
        source: "/email-marketing-for-local-business",
        destination: "/solutions/professional-services",
        permanent: true,
      },
      // Mailchimp SEO cluster → canonical trio + alternative hub
      { source: "/vs/mailchimp", destination: "/compare/mailchimp", permanent: true },
      { source: "/alternatives/mailchimp", destination: "/mailchimp-alternative", permanent: true },
      { source: "/switch-from-mailchimp", destination: "/migrate/mailchimp", permanent: true },
      {
        source: "/guides/how-to-switch-from-mailchimp",
        destination: "/migrate/mailchimp",
        permanent: true,
      },
      {
        source: "/guides/mailchimp-vs-sendfable-pricing",
        destination: "/mailchimp-pricing-alternative",
        permanent: true,
      },
      {
        source: "/guides/best-mailchimp-alternative-for-small-businesses",
        destination: "/mailchimp-alternative",
        permanent: true,
      },
      {
        source: "/mailchimp-alternative-for-small-business",
        destination: "/mailchimp-alternative",
        permanent: true,
      },
      {
        source: "/mailchimp-alternative-for-local-business",
        destination: "/mailchimp-alternative",
        permanent: true,
      },
      {
        source: "/mailchimp-alternative-for-restaurants",
        destination: "/solutions/restaurants",
        permanent: true,
      },
      {
        source: "/mailchimp-alternative-for-nonprofits",
        destination: "/solutions/nonprofits",
        permanent: true,
      },
      {
        source: "/email-marketing-without-crm",
        destination: "/email-marketing-for-small-business",
        permanent: true,
      },
      // Keyword consolidation — same commercial intent as retained canonicals
      {
        source: "/best-affordable-email-marketing",
        destination: "/cheap-email-marketing",
        permanent: true,
      },
      {
        source: "/small-business-newsletter-software",
        destination: "/email-newsletter-software",
        permanent: true,
      },
      // Same "best for SMB" intent as the fuller playbook page
      {
        source: "/best-email-marketing-for-small-business",
        destination: "/email-marketing-for-small-business",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
