"use client";

import { MotionConfig } from "motion/react";
import { usePathname } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import {
  CommandMenu,
  CommandMenuProvider,
} from "@/components/command/CommandMenu";
import { Toaster } from "@/components/feedback/Toaster";
import type { NavBadges } from "@/lib/nav-badges";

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
      <CommandMenuProvider>
        <Navbar starCount={starCount} badges={badges} />
        <main className="pt-(--navbar-height)">{children}</main>
        <CommandMenu />
        <Toaster />
      </CommandMenuProvider>
    </MotionConfig>
  );
}
