import type { NavBadgeKind } from "@/lib/nav-badges";
import { cn } from "@/lib/utils";

/**
 * Small chip after a nav label: brand tint for new, neutral with a dashed
 * border for updated. Inline, so a long label wraps with the chip.
 */
export function NavBadge({
  badge,
  className,
}: {
  badge: NavBadgeKind;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "ml-2 inline-flex h-[18px] items-center rounded-[5px] border px-1.5 align-middle text-[11px] leading-none font-medium tracking-normal whitespace-nowrap",
        badge === "new"
          ? "border-primary/30 text-primary bg-[color-mix(in_oklch,var(--primary)_10%,var(--background))]"
          : "border-foreground/30 bg-background text-muted-foreground border-dashed",
        className,
      )}
    >
      {badge === "new" ? "New" : "Updated"}
    </span>
  );
}
