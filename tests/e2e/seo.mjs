/**
 * SEO regression suite — metadata, OG images, structured data, sitemap.
 * Run: bun tests/e2e/seo.mjs [baseUrl]
 */

const BASE = process.argv[2] || "http://localhost:3000";
import registryConfig from "../../registry.json";

const componentItems = registryConfig.items.filter(
  (item) => item.type !== "registry:hook",
);
const EXPECTED_COMPONENT_URLS = componentItems.length;
let passed = 0;
let failed = 0;

function assert(cond, label, extra) {
  if (cond) {
    passed++;
    console.log("  ✓ " + label);
  } else {
    failed++;
    console.log(
      "  ✗ " +
        label +
        (extra !== undefined ? " — " + String(extra).slice(0, 200) : ""),
    );
  }
}

async function html(path) {
  const r = await fetch(BASE + path);
  return { status: r.status, text: await r.text() };
}

(async () => {
  console.log("\nSEO regression — home page:");
  let h = await html("/");
  assert(h.status === 200, "/ returns 200");
  assert(
    h.text.includes(
      "<title>Kick UI — Animated Web3 UI you can copy, own, and ship.</title>",
    ),
    "default title with tagline",
  );
  assert(h.text.includes("og:title"), "og:title present");
  assert(h.text.includes('og:type" content="website'), "og:type website");
  assert(
    h.text.includes(registryConfig.homepage),
    "absolute og:url / metadataBase applied",
  );
  assert(
    h.text.includes('twitter:card" content="summary_large_image'),
    "twitter card large",
  );
  assert(h.text.includes('rel="canonical"'), "canonical link present");
  assert(h.text.includes("application/ld+json"), "JSON-LD present");
  assert(
    h.text.includes('"@type":"WebSite"') &&
      h.text.includes('"@type":"Organization"'),
    "WebSite + Organization schema",
  );
  assert(
    h.text.includes("max-image-preview"),
    "googleBot max-image-preview directive",
  );

  console.log("\nSEO regression — component page:");
  h = await html("/components/timeframe-tabs");
  assert(h.status === 200, "component page 200");
  assert(
    h.text.includes(
      "<title>React Timeframe Tabs for Trading Charts | Kick UI</title>",
    ),
    "templated title",
  );
  assert(h.text.includes('og:type" content="article'), "og:type article");
  assert(
    h.text.includes('href="/components/timeframe-tabs"'),
    "canonical to component path",
  );
  assert(
    h.text.includes('"@type":"SoftwareSourceCode"'),
    "SoftwareSourceCode schema",
  );
  assert(h.text.includes('"@type":"BreadcrumbList"'), "BreadcrumbList schema");

  console.log("\nOG image routes:");
  // Component pages use their own generated image (opengraph-image route).
  const pageOgImage =
    /<meta[^>]*property="og:image"[^>]*content="([^"]+)"/.exec(h.text)?.[1] ??
    "";
  let pageOgPathOk = false;
  try {
    pageOgPathOk = new URL(pageOgImage, BASE).pathname.startsWith(
      "/components/timeframe-tabs/opengraph-image",
    );
  } catch {
    pageOgPathOk = false;
  }
  assert(pageOgPathOk, "component page uses its own OG image", pageOgImage);
  let r = await fetch(`${BASE}/og-image.png`);
  assert(
    r.status === 200 &&
      (r.headers.get("content-type") || "").includes("image/png"),
    "root OG image 200 PNG",
  );
  const buf = Buffer.from(await r.arrayBuffer());
  assert(
    buf.length > 10000,
    `OG image has real content (${Math.round(buf.length / 1024)}KB)`,
  );

  console.log("\nSitemap & robots:");
  const sm = await html("/sitemap.xml");
  assert(sm.status === 200, "sitemap 200");
  const foundComponentUrls = [
    ...sm.text.matchAll(
      /<loc>([^<]*\/(?:components|templates)\/[^<]*)<\/loc>/g,
    ),
  ].map((match) => match[1]);
  const expectedComponentUrls = componentItems.map(
    (item) =>
      `${registryConfig.homepage}/${item.categories?.includes("template") ? "templates" : "components"}/${item.name}`,
  );
  const missingUrls = expectedComponentUrls.filter(
    (url) => !foundComponentUrls.includes(url),
  );
  const extraUrls = foundComponentUrls.filter(
    (url) => !expectedComponentUrls.includes(url),
  );
  assert(
    missingUrls.length === 0 &&
      extraUrls.length === 0 &&
      foundComponentUrls.length === expectedComponentUrls.length,
    `sitemap lists all ${EXPECTED_COMPONENT_URLS} components and templates`,
    `missing=${missingUrls.join(",") || "none"} extra=${extraUrls.join(",") || "none"} found=${foundComponentUrls.length}`,
  );
  const rb = await html("/robots.txt");
  assert(
    rb.text.includes(`Sitemap: ${registryConfig.homepage}/sitemap.xml`),
    "robots references sitemap",
  );
  assert(
    !sm.text.includes("/playground"),
    "sitemap excludes noindex playground",
  );

  console.log("\nNoindex hygiene:");
  const pg = await html("/playground");
  assert(pg.status === 200, "playground returns 200", pg.status);
  assert(pg.text.includes("noindex"), "playground is noindex");

  console.log("\n══════════════════════════════");
  console.log(`RESULTS: ${passed} passed, ${failed} failed`);
  process.exitCode = failed > 0 ? 1 : 0;
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
