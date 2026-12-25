"use client";

import React, { useMemo, useRef, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

import {
  getActiveCategories,
  sidebarStaticSections,
  type SidebarCategory,
  type SidebarStaticSection,
} from "@/config/Sidebar";
import {
  categoryIcons,
  staticItemIcons,
  staticSectionIcons,
} from "@/config/sidebar-icons";
import type { KickIcon } from "@/components/svgs/icons/KickIcons";
import { NavGroup, NavGroupScript } from "./NavGroup";
import type { NavBadges } from "@/lib/nav-badges";
import { NavBadge } from "./NavBadge";

/** Height of the bottom fade (h-24); a revealed link must clear it. */
const FADE = 96;

// ─── Nav Item ────────────────────────────────────────────────────────────────

function NavItem({
  path,
  label,
  badge,
  icon: Icon,
  isActive,
}: {
  path: string;
  label: string;
  badge?: NavBadges[string];
  icon?: KickIcon;
  isActive: boolean;
}) {
  // External profile links leave the app in a new tab; internal links
  // stay client-side rendered.
  const isExternal = path.startsWith("http");
  return (
    <Link
      href={path}
      target={isExternal ? "_blank" : undefined}
      rel={isExternal ? "noreferrer" : undefined}
      data-sidebar-active={isActive ? "true" : undefined}
      aria-current={isActive ? "page" : undefined}
      className={cn(
        "group relative flex cursor-pointer items-center rounded-md px-3 py-1.5 text-[15px] transition-colors duration-150 pointer-coarse:min-h-11",
        isActive
          ? "text-primary bg-primary/6 font-medium"
          : "text-muted-foreground hover:text-foreground hover:bg-muted/40",
      )}
    >
      {/* Indicator line: shows on hover and stays once active */}
      <div
        aria-hidden="true"
        className={cn(
          "bg-primary absolute h-2.5 w-0.5 rounded-full transition-[opacity,scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-[opacity]",
          !isActive &&
            "scale-y-50 opacity-0 group-hover:scale-y-100 group-hover:opacity-100 motion-reduce:scale-y-100",
        )}
        style={{ left: "-16px", top: "calc(50% - 5px)" }}
      />

      {/* Label nudge */}
      <div
        className={cn(
          "flex min-w-0 items-center transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none motion-reduce:group-hover:translate-x-0",
          !isActive && "group-hover:translate-x-[5px]",
        )}
      >
        {Icon && <Icon aria-hidden="true" className="mr-2.5 size-4 shrink-0" />}
        <span className="min-w-0">{label}</span>
        {badge && <NavBadge badge={badge} className="shrink-0" />}
      </div>
    </Link>
  );
}

// ─── Category Section ────────────────────────────────────────────────────────

export function CategorySection({
  category,
  badges,
  pathname,
}: {
  category: SidebarCategory;
  badges: NavBadges;
  pathname: string;
}) {
  if (category.items.length === 0) return null;

  const isCategoryActive = category.items.some(
    (item) => pathname === `${category.basePath}/${item.slug}`,
  );
  const Icon = categoryIcons[category.category];

  return (
    <NavGroup
      id={category.category}
      active={isCategoryActive}
      className={cn(
        "pr-2",
        isCategoryActive ? "text-primary" : "text-muted-foreground",
      )}
      heading={
        <span
          className={cn(
            "flex items-center gap-2 py-1 text-[13px] font-semibold tracking-wider transition-colors duration-150 select-none pointer-coarse:min-h-11",
            !isCategoryActive && "group-hover/summary:text-foreground",
          )}
        >
          <Icon
            className="size-4 shrink-0 [--icon-accent:var(--primary)]"
            aria-hidden="true"
          />
          {category.title}
        </span>
      }
    >
      {/* Items list with vertical guide line starting from the top */}
      <div className="before:bg-border/70 relative space-y-0.5 pt-1 pl-4 before:absolute before:top-4 before:bottom-[12px] before:left-0 before:w-[1.7px]">
        {category.items.map((item) => {
          const path = `${category.basePath}/${item.slug}`;
          return (
            <div key={item.slug}>
              <NavItem
                path={path}
                label={item.label}
                badge={badges[item.slug]}
                isActive={pathname === path}
              />
            </div>
          );
        })}
      </div>
    </NavGroup>
  );
}

// ─── Static Section (hand-written pages: resources, guides) ────────────────

export function StaticSection({
  section,
  pathname,
}: {
  section: SidebarStaticSection;
  pathname: string;
}) {
  const isSectionActive =
    pathname === section.href ||
    section.items.some((item) => pathname === item.href);
  const Icon = staticSectionIcons[section.title];
  const icon = Icon && (
    <Icon
      className="size-4 shrink-0 [--icon-accent:var(--primary)]"
      aria-hidden="true"
    />
  );

  if (section.href) {
    return (
      <Link
        href={section.href}
        aria-current={isSectionActive ? "page" : undefined}
        data-sidebar-active={isSectionActive ? "true" : undefined}
        className={cn(
          "focus-visible:ring-ring mr-2 flex items-center gap-2 rounded-md py-1 text-[13px] font-semibold tracking-wider transition-colors duration-150 outline-none select-none focus-visible:ring-2",
          isSectionActive
            ? "text-primary"
            : "text-muted-foreground hover:text-foreground",
        )}
      >
        {icon}
        {section.title}
      </Link>
    );
  }

  return (
    <div>
      <div
        className={cn(
          "mb-2 flex items-center gap-2 text-[13px] font-semibold tracking-wider select-none",
          isSectionActive ? "text-primary" : "text-muted-foreground",
        )}
      >
        {icon}
        {section.title}
      </div>

      <div className="before:bg-border/70 relative space-y-0.5 pr-2 pl-4 before:absolute before:top-3 before:bottom-3 before:left-0 before:w-[1.7px]">
        {section.items.map((item) => (
          <div key={item.href}>
            <NavItem
              path={item.href}
              label={item.label}
              icon={staticItemIcons[item.href]}
              isActive={pathname === item.href}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Main Sidebar ────────────────────────────────────────────────────────────

export default function Sidebar({ badges }: { badges: NavBadges }) {
  const pathname = usePathname();
  const desktopScrollRef = useRef<HTMLDivElement>(null);

  /**
   * Reveal the active item instead of resetting the list to the top.
   *
   * Resetting to 0 on every navigation threw away the reader's position, so
   * picking a component near the end of a long category snapped the whole
   * list back to the first entry. Measuring each container by hand keeps the
   * page itself still — Element.scrollIntoView would walk up and scroll the
   * window too, which fights the sticky sidebar.
   *
   * Only the desktop rail is rendered: the sidebar is hidden below lg.
   */
  useEffect(() => {
    const container = desktopScrollRef.current;
    if (!container) return;

    const active = container.querySelector<HTMLElement>(
      '[data-sidebar-active="true"]',
    );
    if (!active) return;

    const containerBox = container.getBoundingClientRect();
    const activeBox = active.getBoundingClientRect();

    // Only move when the item is actually clipped, so re-selecting a
    // visible item leaves the list exactly where the reader left it.
    if (activeBox.top < containerBox.top) {
      container.scrollTop -= containerBox.top - activeBox.top;
    } else if (activeBox.bottom > containerBox.bottom - FADE) {
      container.scrollTop += activeBox.bottom - (containerBox.bottom - FADE);
    }
  }, [pathname]);

  const visibleCategories = useMemo(() => getActiveCategories(), []);

  const NavigationContent = (
    <div className="relative pb-28">
      <div className="space-y-6">
        {sidebarStaticSections.map((section) => (
          <StaticSection
            key={section.title}
            section={section}
            pathname={pathname}
          />
        ))}
        {visibleCategories.map((cat) => (
          <CategorySection
            key={cat.title}
            category={cat}
            badges={badges}
            pathname={pathname}
          />
        ))}
        <NavGroupScript />
      </div>
    </div>
  );

  return (
    /* ─── Desktop Sidebar ───────────────────────────────────── */
    <div className="relative hidden h-full w-full lg:block">
      <div className="relative h-full overflow-hidden">
        <div
          ref={desktopScrollRef}
          className="scrollbar-hide h-full overflow-y-auto px-2"
        >
          {NavigationContent}
        </div>

        {/* Bottom fade‑out gradient */}
        <div className="from-background pointer-events-none absolute bottom-0 left-0 z-10 h-24 w-full bg-linear-to-t to-transparent" />
      </div>
    </div>
  );
}
