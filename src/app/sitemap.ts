import type { MetadataRoute } from "next";
import { componentIndex } from "@/generated/component-index";
import { guideHref, guideSections } from "@/config/docs";
import { SITE_CONFIG } from "@/lib/site-config";
import { getTemplateDocs, docHref } from "@/lib/component-docs";

export default function sitemap(): MetadataRoute.Sitemap {
  // lastModified only where the doc records a real `added`/`updated` date:
  // fabricated `new Date()` values erode crawler trust in the signal.
  // `/playground` is deliberately excluded: it serves `noindex`, and a
  // sitemap must list only URLs intended for indexing.
  const staticRoutes = [
    "",
    "/components",
    "/templates",
    "/changelog",
    "/wallet-kit",
    "/llms.txt",
    "/llms-full.txt",
  ].map((route) => ({
    url: `${SITE_CONFIG.url}${route}`,
  }));

  const componentRoutes = componentIndex
    .filter((component) => (component.category as string) !== "templates")
    .map((component) => ({
      url: `${SITE_CONFIG.url}/components/${component.slug}`,
      lastModified: component.updated ?? component.added,
    }));

  const templateRoutes = getTemplateDocs().map((doc) => ({
    url: `${SITE_CONFIG.url}${docHref(doc)}`,
    lastModified: doc.updated ?? doc.added,
  }));

  const guideRoutes = guideSections
    .flatMap((section) => section.pages)
    .map((page) => ({
      url: `${SITE_CONFIG.url}${guideHref(page.slug)}`,
    }));

  return [
    ...staticRoutes,
    ...componentRoutes,
    ...templateRoutes,
    ...guideRoutes,
  ];
}
