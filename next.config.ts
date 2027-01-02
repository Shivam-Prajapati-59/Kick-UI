import type { NextConfig } from "next";
import { DEFAULT_GUIDE_SLUG, guideHref } from "./src/config/docs";
import { SITE_CONFIG } from "./src/lib/site-config";

const DOC_FILES = [
  "content/components/**/*",
  "registry.json",
  "registry/new-york/**/*",
];

const OG_COMPONENT_IMAGES = ["./public/og/components/**/*"];

const MARKDOWN_SECTIONS = ["components", "templates", "docs"];
const ASKS_FOR_MARKDOWN = [
  {
    type: "header" as const,
    key: "accept",
    value: "(.*)text/markdown(.*)",
  },
];

const nextConfig: NextConfig = {
  devIndicators: false,
  // component-docs reads these at render time (including ISR revalidation);
  // the dynamic fs access is excluded from tracing, so include them explicitly.
  // Keys are globs: brackets must be escaped or Turbopack never matches them.
  outputFileTracingIncludes: {
    "/components/\\[slug\\]": [...DOC_FILES, ...OG_COMPONENT_IMAGES],
    "/components/\\[slug\\]/opengraph-image*": OG_COMPONENT_IMAGES,
    "/templates/\\[slug\\]/opengraph-image*": OG_COMPONENT_IMAGES,
    "/preview/\\[slug\\]": DOC_FILES,
    "/view/\\[slug\\]": DOC_FILES,
    "/md/components/\\[slug\\]": DOC_FILES,
    "/md/templates/\\[slug\\]": DOC_FILES,
  },
  images: {
    // 90 keeps the template captures crisp; everything else uses the default.
    qualities: [75, 90],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "assets.coingecko.com",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
    ],
  },
  async rewrites() {
    const afterFiles = [
      {
        source: "/components/:slug\\.md",
        destination: "/md/components/:slug",
      },
      {
        source: "/templates/:slug\\.md",
        destination: "/md/templates/:slug",
      },
      {
        source: "/docs/:slug\\.md",
        destination: "/md/docs/:slug",
      },
      {
        source: "/wallet-kit\\.md",
        destination: "/md/wallet-kit",
      },
      // PostHog through our own domain (src/instrumentation-client.ts), so ad
      // blockers keep it. The static and array routes must precede the catch-all.
      {
        source: "/kxp/static/:path*",
        destination: "https://us-assets.i.posthog.com/static/:path*",
      },
      {
        source: "/kxp/array/:path*",
        destination: "https://us-assets.i.posthog.com/array/:path*",
      },
      {
        source: "/kxp/:path*",
        destination: "https://us.i.posthog.com/:path*",
      },
    ];

    return {
      // Agents that ask for markdown get it at the page's own URL.
      beforeFiles: [
        ...MARKDOWN_SECTIONS.map((section) => ({
          source: `/${section}/:slug([a-z0-9-]+)`,
          has: ASKS_FOR_MARKDOWN,
          destination: `/md/${section}/:slug`,
        })),
        {
          source: "/wallet-kit",
          has: ASKS_FOR_MARKDOWN,
          destination: "/md/wallet-kit",
        },
      ],
      afterFiles,
    };
  },
  // PostHog's API paths end in "/" and would otherwise get a 308 redirect.
  // Every page sets a canonical URL, so "/page/" and "/page" don't compete.
  skipTrailingSlashRedirect: true,
  async redirects() {
    const legacyHosts = ["kick-ui.vercel.app", "kickui.xyz"];

    return [
      {
        source: "/docs",
        destination: guideHref(DEFAULT_GUIDE_SLUG),
        permanent: true,
      },
      {
        source: "/docs/ai",
        destination: guideHref("mcp"),
        permanent: true,
      },
      {
        source: "/docs/ai\\.md",
        destination: `${guideHref("mcp")}.md`,
        permanent: true,
      },
      ...legacyHosts.map((host) => ({
        source: "/:path*",
        has: [{ type: "host" as const, value: host }],
        destination: `${SITE_CONFIG.url}/:path*`,
        permanent: true,
      })),
    ];
  },
  // Every file name under public/previews and public/hero carries a content hash
  // (light.<hash>.webp), so they can be cached forever. A changed file needs a new name.
  async headers() {
    return [
      ...MARKDOWN_SECTIONS.map((section) => ({
        source: `/${section}/:slug([a-z0-9-]+)`,
        headers: [{ key: "Vary", value: "Accept" }],
      })),
      {
        source: "/wallet-kit",
        headers: [{ key: "Vary", value: "Accept" }],
      },
      {
        source: "/:folder(previews|hero)/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
