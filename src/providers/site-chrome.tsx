"use client";

import Navbar from "@/components/layout/Navbar";
import {
  CommandMenu,
  CommandMenuProvider,
} from "@/components/command/CommandMenu";
import { Toaster } from "@/components/feedback/Toaster";
import { StarPrompt } from "@/components/feedback/StarPrompt";
import type { NavBadges } from "@/lib/nav-badges";

/** Docs chrome around every page except the /preview/* iframes. */
export default function SiteChrome({
  children,
  starCount,
  badges,
}: {
  children: React.ReactNode;
  starCount: number | null;
  badges: NavBadges;
}) {
  return (
    <CommandMenuProvider>
      <Navbar starCount={starCount} badges={badges} />
      <main className="pt-(--navbar-height)">{children}</main>
      <CommandMenu />
      <Toaster />
      <StarPrompt />
    </CommandMenuProvider>
  );
}
