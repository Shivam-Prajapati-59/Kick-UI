import type { ComponentType } from "react";
import { Copy } from "lucide-react";
import { cn } from "@/lib/utils";

// A touch of blur makes two shapes read as one that changes.
export const COPY_SWAP =
  "transition-[scale,opacity,filter] duration-250 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-opacity";
export const COPY_SWAPPED_OUT = "opacity-0 blur-[2px] motion-safe:scale-[0.8]";

/** The idle icon softens away while a check draws itself in its place. */
export function CopyIcon({
  copied,
  icon: Icon = Copy,
  className = "size-4",
}: {
  copied: boolean;
  icon?: ComponentType<{ className?: string }>;
  className?: string;
}) {
  return (
    <span aria-hidden="true" className="grid shrink-0 *:[grid-area:1/1]">
      <Icon className={cn(className, COPY_SWAP, copied && COPY_SWAPPED_OUT)} />
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.25"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={cn(className, COPY_SWAP, !copied && COPY_SWAPPED_OUT)}
      >
        <path
          d="m4 12.5 5 5L20 6.5"
          pathLength="1"
          strokeDasharray="1"
          className={cn(
            "ease-[cubic-bezier(0.23,1,0.32,1)] motion-safe:transition-[stroke-dashoffset]",
            copied
              ? "delay-75 duration-350 [stroke-dashoffset:0]"
              : // Rewinds once the check has faded out.
                "delay-250 duration-0 [stroke-dashoffset:1]",
          )}
        />
      </svg>
    </span>
  );
}
