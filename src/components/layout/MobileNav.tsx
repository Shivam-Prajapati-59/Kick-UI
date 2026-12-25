"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

import { KickButton } from "@/components/custom/KickButton";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { sidebarCategories, sidebarStaticSections } from "@/config/Sidebar";
import type { NavBadges } from "@/lib/nav-badges";
import { CategorySection, StaticSection } from "@/components/navs/Sidebar";
import { cn } from "@/lib/utils";

type NavItem = {
  title: string;
  href: string;
};

export function MobileNav({
  items,
  badges,
  className,
}: {
  items: NavItem[];
  badges: NavBadges;
  className?: string;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // The menu button is hidden at lg, so a rotated tablet would keep the panel open with no way to close it.
  useEffect(() => {
    if (!open) return;
    const desktop = window.matchMedia("(min-width: 1024px)");
    const onChange = (event: MediaQueryListEvent) => {
      if (event.matches) setOpen(false);
    };
    desktop.addEventListener("change", onChange);
    return () => desktop.removeEventListener("change", onChange);
  }, [open]);

  const browseItems = items.map((item) => ({
    label: item.title,
    href: item.href,
  }));

  // Single-page sections (Wallet Kit) are already listed under Browse.
  const staticSections = sidebarStaticSections.filter(
    (section) => !section.href,
  );

  return (
    <Sheet open={open} onOpenChange={setOpen} modal={false}>
      <SheetTrigger asChild>
        <KickButton
          variant="soft"
          className={cn("group/toggle flex flex-col gap-1.5", className)}
          size="icon-sm"
          aria-label="Open navigation menu"
        >
          <span className="bg-foreground flex h-0.5 w-5 transform rounded-[1px] transition-transform group-data-[state=open]/toggle:translate-y-2 group-data-[state=open]/toggle:rotate-45" />
          <span className="bg-foreground flex h-0.5 w-5 transform rounded-[1px] transition-opacity group-data-[state=open]/toggle:opacity-0" />
          <span className="bg-foreground flex h-0.5 w-5 transform rounded-[1px] transition-transform group-data-[state=open]/toggle:-translate-y-2 group-data-[state=open]/toggle:-rotate-45" />
          <span className="sr-only">Toggle Menu</span>
        </KickButton>
      </SheetTrigger>

      <SheetContent
        side="left"
        overlayClassName="hidden"
        className="bg-background top-16 h-[calc(100dvh-4rem)] w-screen max-w-none gap-0 border-0 p-0 shadow-none ease-[cubic-bezier(0.32,0.72,0,1)] data-[state=closed]:duration-200 data-[state=open]:duration-300 motion-reduce:animate-none! motion-reduce:transition-none sm:max-w-none [&>button:last-child]:hidden"
      >
        <SheetTitle className="sr-only">Site navigation</SheetTitle>
        <div className="flex-1 [scrollbar-gutter:stable] overflow-y-auto px-5 py-6">
          <nav
            className="w-full max-w-sm space-y-6"
            onClick={(event) => {
              if ((event.target as HTMLElement).closest("a")) setOpen(false);
            }}
          >
            <StaticSection
              section={{ title: "Browse", items: browseItems }}
              pathname={pathname}
            />
            {staticSections.map((section) => (
              <StaticSection
                key={section.title}
                section={section}
                pathname={pathname}
              />
            ))}
            {sidebarCategories.map((category) => (
              <CategorySection
                key={category.title}
                category={category}
                badges={badges}
                pathname={pathname}
              />
            ))}
          </nav>
        </div>
      </SheetContent>
    </Sheet>
  );
}
