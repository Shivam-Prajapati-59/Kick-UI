import { componentIndex } from "@/generated/component-index";
import { guideHref, guideSections } from "./docs";
import {
  componentCategories,
  type ComponentCategory,
} from "@/lib/component-categories";
import { SITE_CONFIG } from "@/lib/site-config";

export interface SidebarItem {
  label: string;
  slug: string;
}

export interface SidebarCategory {
  category: ComponentCategory;
  title: string;
  basePath: "/components";
  items: SidebarItem[];
}

export const sidebarCategories: SidebarCategory[] = componentCategories
  .filter((category) => (category.id as string) !== "templates")
  .map((category) => ({
    category: category.id,
    title: category.label,
    basePath: "/components",
    items: componentIndex
      .filter((component) => component.category === category.id)
      .map((component) => ({ label: component.title, slug: component.slug })),
  }));

export function getActiveCategories() {
  return sidebarCategories.filter((category) => category.items.length > 0);
}

export interface SidebarStaticItem {
  label: string;
  href: string;
}

export interface SidebarStaticSection {
  /** Set when the section is a single page: the heading itself is the link. */
  href?: string;
  title: string;
  items: SidebarStaticItem[];
}

const getStarted = guideSections
  .filter((section) => section.title === "Get Started")
  .map((section) => ({
    title: section.title,
    items: [
      ...section.pages.map((page) => ({
        label: page.title,
        href: guideHref(page.slug),
      })),
      { label: "Changelog", href: "/changelog" },
    ],
  }));

/**
 * Hand-written sections for non-component pages (personal links, guides).
 * Guide entries derive from src/config/docs.ts; the Setup guides group is
 * not listed here and is reached from the Installation page. Rendered above
 * the generated component categories wherever the sidebar appears.
 */
export const sidebarStaticSections: SidebarStaticSection[] = [
  {
    title: "Follow for Updates",
    items: [
      {
        label: `${SITE_CONFIG.twitterHandle} on X`,
        href: SITE_CONFIG.twitter,
      },
    ],
  },
  ...getStarted,
  { title: "Wallet Kit", href: "/wallet-kit", items: [] },
];
