"use client";

import React, { useState, useMemo, useRef, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTrigger,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";

import { motion } from "motion/react";
import {
  getActiveCategories,
  sidebarStaticSections,
  type SidebarCategory,
  type SidebarStaticSection,
} from "@/config/Sidebar";
import { categoryIcons, staticSectionIcons } from "@/config/sidebar-icons";
import type { NavBadges } from "@/lib/nav-badges";
import { NavBadge } from "./NavBadge";

// ─── Animation Presets ───────────────────────────────────────────────────────

const spring = { type: "spring" as const, duration: 0.35, bounce: 0.15 };

// ─── Nav Item ────────────────────────────────────────────────────────────────

function NavItem({
  path,
  label,
  badge,
  isActive,
  closeMobile,
}: {
  path: string;
  label: string;
  badge?: NavBadges[string];
  isActive: boolean;
  closeMobile: () => void;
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
      onClick={(event) => {
        if (
          event.defaultPrevented ||
          event.button !== 0 ||
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey
        ) {
          return;
        }
        // No manual scrolling: Next.js restores scroll natively on
        // navigation, and a forced scrollTo fights the transition.
        closeMobile();
      }}
      className={cn(
        "group relative flex cursor-pointer items-center rounded-md px-3 py-1.5 text-[15px] transition-colors duration-150",
        isActive
          ? "text-primary bg-primary/6 font-medium"
          : "text-muted-foreground hover:text-foreground hover:bg-muted/40",
      )}
    >
      {/* Active indicator line */}
      {isActive && (
        <motion.div
          layoutId="sidebar-active-indicator"
          className="bg-primary absolute z-10 h-2.5 w-0.5 rounded-full"
          style={{ left: "-16px", top: "calc(50% - 5px)" }}
          transition={spring}
        />
      )}

      {/* Hover indicator line */}
      {!isActive && (
        <div
          aria-hidden="true"
          className="bg-primary absolute h-2.5 w-0.5 scale-y-50 rounded-full opacity-0 transition-[opacity,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:scale-y-100 group-hover:opacity-100 motion-reduce:scale-y-100 motion-reduce:transition-[opacity]"
          style={{ left: "-16px", top: "calc(50% - 5px)" }}
        />
      )}

      {/* Label nudge */}
      <div
        className={cn(
          "flex min-w-0 items-center transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none motion-reduce:group-hover:translate-x-0",
          !isActive && "group-hover:translate-x-[5px]",
        )}
      >
        <span className="min-w-0">{label}</span>
        {badge && <NavBadge badge={badge} className="shrink-0" />}
      </div>
    </Link>
  );
}

// ─── Category Section ────────────────────────────────────────────────────────

function CategorySection({
  category,
  badges,
  pathname,
  closeMobile,
}: {
  category: SidebarCategory;
  badges: NavBadges;
  pathname: string;
  closeMobile: () => void;
}) {
  if (category.items.length === 0) return null;

  const isCategoryActive = category.items.some(
    (item) => pathname === `${category.basePath}/${item.slug}`,
  );
  const Icon = categoryIcons[category.category];

  return (
    <div>
      {/* Section header — sits ABOVE the vertical line */}
      <div
        className={cn(
          "mb-2 flex items-center gap-2 text-[13px] font-semibold tracking-wider select-none",
          isCategoryActive ? "text-primary" : "text-muted-foreground",
        )}
      >
        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
        {category.title}
      </div>

      {/* Items list with vertical guide line starting from the top */}
      <div className="before:bg-border/70 relative space-y-0.5 pr-2 pl-4 before:absolute before:top-3 before:bottom-[12px] before:left-0 before:w-[1.7px]">
        {category.items.map((item) => {
          const path = `${category.basePath}/${item.slug}`;
          return (
            <div key={item.slug}>
              <NavItem
                path={path}
                label={item.label}
                badge={badges[item.slug]}
                isActive={pathname === path}
                closeMobile={closeMobile}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Static Section (hand-written pages: resources, guides) ────────────────

function StaticSection({
  section,
  pathname,
  closeMobile,
}: {
  section: SidebarStaticSection;
  pathname: string;
  closeMobile: () => void;
}) {
  const isSectionActive = section.items.some((item) => pathname === item.href);
  const Icon = staticSectionIcons[section.title];

  return (
    <div>
      <div
        className={cn(
          "mb-2 flex items-center gap-2 text-[13px] font-semibold tracking-wider select-none",
          isSectionActive ? "text-primary" : "text-muted-foreground",
        )}
      >
        {Icon && <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />}
        {section.title}
      </div>

      <div className="before:bg-border/70 relative space-y-0.5 pr-2 pl-4 before:absolute before:top-3 before:bottom-3 before:left-0 before:w-[1.7px]">
        {section.items.map((item) => (
          <div key={item.href}>
            <NavItem
              path={item.href}
              label={item.label}
              isActive={pathname === item.href}
              closeMobile={closeMobile}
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
  const [isOpen, setIsOpen] = useState(false);
  const desktopScrollRef = useRef<HTMLDivElement>(null);
  const mobileScrollRef = useRef<HTMLDivElement>(null);

  /**
   * Reveal the active item instead of resetting the list to the top.
   *
   * Resetting to 0 on every navigation threw away the reader's position, so
   * picking a component near the end of a long category snapped the whole
   * list back to the first entry. Measuring each container by hand keeps the
   * page itself still — Element.scrollIntoView would walk up and scroll the
   * window too, which fights the sticky sidebar.
   *
   * Both containers are handled: the mobile sheet and the desktop rail render
   * the same nav tree, and only one of them is mounted at a time.
   */
  useEffect(() => {
    for (const ref of [desktopScrollRef, mobileScrollRef]) {
      const container = ref.current;
      if (!container) continue;

      const active = container.querySelector<HTMLElement>(
        '[data-sidebar-active="true"]',
      );
      if (!active) continue;

      const containerBox = container.getBoundingClientRect();
      const activeBox = active.getBoundingClientRect();

      // Only move when the item is actually clipped, so re-selecting a
      // visible item leaves the list exactly where the reader left it.
      if (activeBox.top < containerBox.top) {
        container.scrollTop -= containerBox.top - activeBox.top;
      } else if (activeBox.bottom > containerBox.bottom) {
        container.scrollTop += activeBox.bottom - containerBox.bottom;
      }
    }
  }, [pathname]);

  const closeMobile = () => setIsOpen(false);

  const visibleCategories = useMemo(() => getActiveCategories(), []);

  const NavigationContent = (
    <div className="relative pb-28">
      <div className="space-y-6">
        {sidebarStaticSections.map((section) => (
          <StaticSection
            key={section.title}
            section={section}
            pathname={pathname}
            closeMobile={closeMobile}
          />
        ))}
        {visibleCategories.map((cat) => (
          <CategorySection
            key={cat.title}
            category={cat}
            badges={badges}
            pathname={pathname}
            closeMobile={closeMobile}
          />
        ))}
      </div>
    </div>
  );

  return (
    <>
      {/* ─── Mobile Header & Sheet ─────────────────────────────── */}
      <div className="flex w-full items-center justify-between pb-4 lg:hidden">
        <span className="text-muted-foreground text-sm font-semibold">
          Components Menu
        </span>
        <Sheet open={isOpen} onOpenChange={setIsOpen}>
          <SheetTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              className="text-muted-foreground h-8"
            >
              <Menu className="mr-2 h-4 w-4" data-icon="inline-start" />
              Menu
            </Button>
          </SheetTrigger>
          <SheetContent
            side="left"
            className="bg-background border-r-border/10 w-[300px] p-0 ease-[cubic-bezier(0.32,0.72,0,1)] data-[state=closed]:duration-200 data-[state=open]:duration-300 motion-reduce:animate-none! motion-reduce:transition-none"
          >
            <SheetHeader className="border-border/10 flex h-14 items-center justify-start border-b px-4">
              <SheetTitle className="text-foreground font-bold">
                Kick UI
              </SheetTitle>
            </SheetHeader>
            <div
              ref={mobileScrollRef}
              className="scrollbar-hide h-[calc(100vh-3.5rem)] overflow-y-auto pt-6"
            >
              {NavigationContent}
            </div>
          </SheetContent>
        </Sheet>
      </div>

      {/* ─── Desktop Sidebar ───────────────────────────────────── */}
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
    </>
  );
}
