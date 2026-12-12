"use client";

import dynamic from "next/dynamic";
import { MotionConfig } from "motion/react";
import { usePathname } from "next/navigation";
import type { NavBadges } from "@/lib/nav-badges";

// Split out so the /preview/* iframes never download the navbar and menus.
const SiteChrome = dynamic(() => import("./site-chrome"));

export default function Provider({
  children,
  starCount = null,
  badges,
}: {
  children: React.ReactNode;
  /** Resolved on the server in RootLayout; null hides the navbar star badge. */
  starCount?: number | null;
  /** Live New/Updated chips, dated on the server for the mobile menu. */
  badges: NavBadges;
}) {
  const pathname = usePathname();

  // Component previews run in an iframe and need a clean viewport.
  if (pathname.startsWith("/preview/")) {
    return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
  }

  return (
    <MotionConfig reducedMotion="user">
      <SiteChrome starCount={starCount} badges={badges}>
        {children}
      </SiteChrome>
    </MotionConfig>
  );
}
