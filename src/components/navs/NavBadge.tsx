import type { NavBadgeKind } from "@/lib/nav-badges";
import { cn } from "@/lib/utils";

/**
 * Small chip after a nav label: tinted for new, dashed slot for updated.
 * Inline, so a long label wraps with the chip on its last word.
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
        "ml-2 inline-block rounded-[5px] border px-1.5 py-px text-[11px] leading-4 font-medium tracking-normal whitespace-nowrap",
        badge === "new"
          ? "border-primary/25 bg-primary/10 text-primary"
          : "border-foreground/30 bg-background text-muted-foreground border-dashed",
        className,
      )}
    >
      {badge === "new" ? "New" : "Updated"}
    </span>
  );
}
