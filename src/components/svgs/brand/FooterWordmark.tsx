"use client";

import { useId, useRef } from "react";
import { cn } from "@/lib/utils";

/** "KICKUI" in Space Grotesk Bold, widened 2x, so no font has to load. */
const LETTERS =
  "M1 140.2V3.7H52.9V57.9H60L149.3 3.7H215.8L100.9 71L219.7 140.2H151.3L60 84.9H52.9V140.2ZM227.6 140.2V3.7H279.5V140.2ZM416.5 143Q365.3 143 335.4 128.8Q305.5 114.7 305.5 88.4V55.6Q305.5 29.3 335.4 15.1Q365.3 1 416.5 1Q467.2 1 494.9 14.7Q522.7 28.5 522.7 52.5V53.7H471.5V51.7Q471.5 39.6 458 31.8Q444.4 24 416.5 24Q388.9 24 373.2 32.4Q357.4 40.8 357.4 55.2V88.8Q357.4 103 373.2 111.5Q388.9 120 416.5 120Q444.4 120 458 112.1Q471.5 104.2 471.5 92.3V88.8H522.7V91.5Q522.7 115.5 494.9 129.2Q467.2 143 416.5 143ZM545.5 140.2V3.7H597.4V57.9H604.5L693.8 3.7H760.3L645.4 71L764.2 140.2H695.8L604.5 84.9H597.4V140.2ZM878.3 143Q844.5 143 820.3 136.8Q796.1 130.7 783.3 119.3Q770.5 107.9 770.5 92.3V3.7H822.5V93Q822.5 105.5 836.8 112.7Q851.2 120 878.3 120Q905.5 120 919.8 112.7Q934.2 105.5 934.2 93V3.7H986.1V92.3Q986.1 107.9 973.3 119.3Q960.5 130.7 936.4 136.8Q912.2 143 878.3 143ZM1016.8 140.2V3.7H1068.7V140.2Z";
const WIDTH = 1069.7;
const HEIGHT = 144;

/**
 * Giant outlined wordmark. A colored copy shows under the cursor through a
 * round mask, moved without React so the pointer never re-renders anything.
 */
export default function FooterWordmark({ className }: { className?: string }) {
  const id = useId();
  const spot = useRef<SVGRadialGradientElement>(null);

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      fill="none"
      strokeWidth="1.25"
      aria-hidden="true"
      onPointerMove={(event) => {
        const box = event.currentTarget.getBoundingClientRect();
        const scale = WIDTH / box.width;
        spot.current?.setAttribute(
          "cx",
          String((event.clientX - box.left) * scale),
        );
        spot.current?.setAttribute(
          "cy",
          String((event.clientY - box.top) * scale),
        );
      }}
      className={cn("group block h-auto w-full overflow-visible", className)}
    >
      <defs>
        <linearGradient
          id={`${id}color`}
          gradientUnits="userSpaceOnUse"
          x2={WIDTH}
        >
          <stop stopColor="#8b5cf6" />
          <stop offset="50%" stopColor="#d946ef" />
          <stop offset="100%" stopColor="#06b6d4" />
        </linearGradient>
        <radialGradient
          ref={spot}
          id={`${id}spot`}
          gradientUnits="userSpaceOnUse"
          cx={WIDTH / 2}
          cy={HEIGHT / 2}
          r="170"
        >
          <stop stopColor="white" />
          <stop offset="100%" stopColor="black" />
        </radialGradient>
        <mask id={`${id}mask`} maskUnits="userSpaceOnUse">
          <rect width={WIDTH} height={HEIGHT} fill={`url(#${id}spot)`} />
        </mask>
      </defs>
      <path
        d={LETTERS}
        stroke="currentColor"
        strokeOpacity="0.6"
        vectorEffect="non-scaling-stroke"
      />
      <path
        d={LETTERS}
        stroke={`url(#${id}color)`}
        mask={`url(#${id}mask)`}
        vectorEffect="non-scaling-stroke"
        className="opacity-0 transition-opacity duration-200 ease-out group-hover:opacity-100"
      />
    </svg>
  );
}
