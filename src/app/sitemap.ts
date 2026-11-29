import type { MetadataRoute } from "next";
import { componentIndex } from "@/generated/component-index";
import { guideHref, guideSections } from "@/config/docs";
import { SITE_CONFIG } from "@/lib/site-config";
import { getTemplateDocs, docHref } from "@/lib/component-docs";

export default function sitemap(): MetadataRoute.Sitemap {
  // No lastModified: we don't track real content-modification timestamps,
  // and fabricated `new Date()` values erode crawler trust in the signal.
  // `/playground` is deliberately excluded: it serves `noindex`, and a
  // sitemap must list only URLs intended for indexing.
  const staticRoutes = [
    "",
    "/components",
    "/templates",
    "/llms.txt",
    "/llms-full.txt",
  ].map((route) => ({
    url: `${SITE_CONFIG.url}${route}`,
  }));

  const componentRoutes = componentIndex
    .filter((component) => (component.category as string) !== "templates")
    .map((component) => ({
      url: `${SITE_CONFIG.url}/components/${component.slug}`,
    }));

  const templateRoutes = getTemplateDocs().map((doc) => ({
    url: `${SITE_CONFIG.url}${docHref(doc)}`,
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
