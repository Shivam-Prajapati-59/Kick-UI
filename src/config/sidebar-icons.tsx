import {
  AgentIcon,
  BookIcon,
  ButtonIcon,
  CardsIcon,
  CarouselIcon,
  EffectsIcon,
  HistoryIcon,
  InstallIcon,
  LayoutIcon,
  MarketIcon,
  MenuIcon,
  PaintIcon,
  RocketIcon,
  SectionIcon,
  TypeIcon,
  WalletIcon,
  type KickIcon,
} from "@/components/svgs/icons/KickIcons";
import McpIcon from "@/components/svgs/brand/McpIcon";
import XIcon from "@/components/svgs/brand/XIcon";
import type { ComponentCategory } from "@/lib/component-categories";

/**
 * Icons for the sidebar section headings.
 *
 * Deliberately a lookup keyed by the *existing* ids and titles rather than a
 * field added to the data itself:
 *  - src/lib/component-categories.ts is loaded by the build scripts through
 *    the frontmatter schema, so it must stay pure data (CI also asserts it is
 *    untouched by `registry:build`),
 *  - src/config/docs.ts declares "pure data, zero imports" because pipeline
 *    scripts and the e2e audit import it directly,
 *  - src/config/Sidebar.tsx is imported by tests/guides.test.ts.
 *
 * A `Record` keyed by `ComponentCategory` means TypeScript fails loudly if a
 * new category is added without an icon — add the entry here in the same
 * change. Static sections are keyed by title and tolerate a miss, because
 * those titles are hand-written prose rather than a closed set.
 */

/** Per-category icon. Total by design: every category must have one. */
export const categoryIcons: Record<ComponentCategory, KickIcon> = {
  "web3-widgets": WalletIcon,
  charts: MarketIcon,
  carousels: CarouselIcon,
  cards: CardsIcon,
  buttons: ButtonIcon,
  "text-animations": TypeIcon,
  "backgrounds-effects": EffectsIcon,
  "navigation-lists": MenuIcon,
  sections: SectionIcon,
  templates: LayoutIcon,
};

/**
 * Per-static-section icon, keyed by `SidebarStaticSection.title`.
 * "Follow for Updates" uses the `XIcon` brand mark; the rest are KickIcons.
 */
export const staticSectionIcons: Partial<Record<string, KickIcon>> = {
  "Follow for Updates": XIcon,
  "Get Started": RocketIcon,
  "Wallet Kit": PaintIcon,
};

/** Per-link icon for the Get Started links, keyed by href. */
export const staticItemIcons: Partial<Record<string, KickIcon>> = {
  "/docs/introduction": BookIcon,
  "/docs/cli": InstallIcon,
  "/docs/mcp": McpIcon,
  "/docs/skills": AgentIcon,
  "/changelog": HistoryIcon,
};
