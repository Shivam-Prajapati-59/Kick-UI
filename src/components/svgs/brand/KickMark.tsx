import { useId } from "react";

import { cn } from "@/lib/utils";

// Both strokes pivot on the stem; on hover of a `group/logo` parent the arm
// and leg spread a few degrees, like a kick. With reduced motion they stay put.
const SWING =
  "transition-[rotate] duration-[450ms] ease-[cubic-bezier(0.22,1,0.36,1)] [transform-box:view-box] [transform-origin:30px_50px] motion-reduce:transition-none";

/** The Kick UI "K": stem, upper arm behind it, and the folded leg on top. */
export function KickMark({ className }: { className?: string }) {
  const id = useId();
  const stem = `${id}-stem`;
  const arm = `${id}-arm`;
  const leg = `${id}-leg`;
  return (
    <svg
      viewBox="16 2 70 96"
      aria-hidden="true"
      className={cn("overflow-visible", className)}
    >
      <defs>
        {/* User-space gradients: a vertical stroke has a zero-width bounding
            box, which would leave a bounding-box gradient unpainted. */}
        <linearGradient
          id={stem}
          gradientUnits="userSpaceOnUse"
          x1="30"
          y1="4"
          x2="30"
          y2="96"
        >
          <stop offset="0" stopColor="#eeb0ff" />
          <stop offset="0.5" stopColor="#c26cf3" />
          <stop offset="1" stopColor="#5a1fc4" />
        </linearGradient>
        <linearGradient
          id={arm}
          gradientUnits="userSpaceOnUse"
          x1="38"
          y1="58"
          x2="82"
          y2="12"
        >
          <stop offset="0" stopColor="#c58cf0" />
          <stop offset="1" stopColor="#ecbdfd" />
        </linearGradient>
        <linearGradient
          id={leg}
          gradientUnits="userSpaceOnUse"
          x1="22"
          y1="38"
          x2="82"
          y2="92"
        >
          <stop offset="0" stopColor="#8f3af6" />
          <stop offset="0.55" stopColor="#6a33f0" />
          <stop offset="1" stopColor="#3127d4" />
        </linearGradient>
      </defs>
      <g className={cn(SWING, "motion-safe:group-hover/logo:rotate-[-7deg]")}>
        <path
          d="M44 52 L74 20"
          stroke={`url(#${arm})`}
          strokeWidth="20"
          strokeLinecap="round"
          fill="none"
        />
      </g>
      <path
        d="M30 14 V86"
        stroke={`url(#${stem})`}
        strokeWidth="20.5"
        strokeLinecap="round"
        fill="none"
      />
      <g className={cn(SWING, "motion-safe:group-hover/logo:rotate-[6deg]")}>
        <path
          d="M30 40 C30 54 40 58 50 60.5 C55 61.8 58 63.5 61 67 L72 82"
          stroke={`url(#${leg})`}
          strokeWidth="20"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </g>
    </svg>
  );
}
