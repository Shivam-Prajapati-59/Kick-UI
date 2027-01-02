import { ArrowLeft, Code2 } from "lucide-react";
import Link from "next/link";
import type { MouseEvent } from "react";
import { KickButton } from "@/components/custom/KickButton";
import { ThemeToggleButton } from "@/components/custom/ThemeToggle";

const divider = <span aria-hidden="true" className="bg-border h-5 w-px" />;

/**
 * Floating bar on the full-page view. It sits at the bottom because templates
 * and heroes have their own navbar, and under z-50 so a demo's dialog covers it.
 */
export function ViewBar({
  title,
  href,
  onBack,
  onCode,
}: {
  title: string;
  /** Docs page of the component. */
  href: string;
  /** Set when the bar sits over the docs page instead of on its own page. */
  onBack?: (event: MouseEvent) => void;
  onCode?: (event: MouseEvent) => void;
}) {
  return (
    <nav
      aria-label="Component view"
      className="border-border bg-card/90 fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 z-40 flex max-w-[calc(100vw-1.5rem)] -translate-x-1/2 items-center gap-1.5 rounded-[calc(var(--kick-radius)+8px)] border p-2 backdrop-blur-md sm:gap-2.5"
    >
      <Link
        href={href}
        onClick={onBack}
        className="text-muted-foreground hover:text-foreground focus-visible:ring-ring flex h-9 items-center gap-1.5 rounded-(--kick-radius) px-3 text-sm font-medium transition-colors outline-none focus-visible:ring-2"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        <span className="max-sm:sr-only">Back</span>
      </Link>
      {divider}
      <span className="text-foreground min-w-0 truncate px-1 text-sm font-medium">
        {title}
      </span>
      {divider}
      <ThemeToggleButton />
      <KickButton asChild>
        <Link href={`${href}#code`} onClick={onCode}>
          <Code2 aria-hidden="true" />
          Code
        </Link>
      </KickButton>
    </nav>
  );
}
