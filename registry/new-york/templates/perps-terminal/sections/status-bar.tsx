"use client";

import { footerLinks } from "../data";
import type { FeedStatus } from "../market";

const LABEL: Record<FeedStatus, string> = {
  live: "Online",
  connecting: "Connecting",
  simulated: "Offline · demo data",
};

export function StatusBar({ status }: { status: FeedStatus }) {
  const online = status === "live";
  return (
    // box-content keeps 32px inside the top border, so the 20px badge centres
    // on whole pixels instead of 5.5px (a blurry half-pixel edge).
    <footer className="border-border bg-background box-content flex h-8 shrink-0 items-center justify-between gap-3 border-t px-3 text-xs">
      <span
        role="status"
        className={`inline-flex h-5 items-center gap-1.5 rounded-md border px-1.5 text-[11px] font-medium transition-colors duration-300 ${
          online
            ? "border-[color-mix(in_oklch,var(--terminal-long)_30%,transparent)] bg-[color-mix(in_oklch,var(--terminal-long)_10%,transparent)] text-(--terminal-long)"
            : "border-border text-(--terminal-subtle)"
        }`}
      >
        <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
        {LABEL[status]}
      </span>
      {footerLinks.length > 0 ? (
        <nav aria-label="Footer" className="flex items-center gap-4">
          {footerLinks.map((link) => (
            <a
              key={link.label}
              href={link.href}
              className="text-muted-foreground hover:text-foreground rounded-sm whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-(--terminal-accent) focus-visible:outline-solid"
            >
              {link.label}
            </a>
          ))}
        </nav>
      ) : null}
    </footer>
  );
}
