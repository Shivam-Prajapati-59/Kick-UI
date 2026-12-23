"use client";

import { motion, useReducedMotion } from "motion/react";

const draw = { duration: 0.7, delay: 0.2, ease: [0.65, 0, 0.35, 1] } as const;

/**
 * Hand-drawn arrow under the navbar star button, nudging visitors to star the repo.
 * Pinned from the GitHub button's left edge so the tip stays under the star icon
 * whatever the star count's width.
 */
export function StarArrow({ show }: { show: boolean }) {
  const reduced = useReducedMotion();
  return (
    <div
      aria-hidden="true"
      className={`text-muted-foreground pointer-events-none absolute top-full right-[calc(100%-4rem)] mt-1 flex items-end gap-1 transition-opacity duration-300 ${
        show ? "opacity-100" : "opacity-0"
      }`}
    >
      <motion.span
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={reduced ? { duration: 0 } : { duration: 0.4, delay: 0.75 }}
        className="mb-1 text-sm whitespace-nowrap"
      >
        Star the repo
      </motion.span>
      <svg
        viewBox="0 0 140 96"
        className="h-[72px] w-[105px] shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <motion.path
          d="M4 88 C30 94 66 88 70 64 C74 38 38 34 36 58 C34 82 70 88 94 70 C112 55 126 36 128 10"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={reduced ? { duration: 0 } : draw}
        />
        <motion.path
          d="M120 20 L128 10 L134 21"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={
            reduced ? { duration: 0 } : { duration: 0.2, delay: 0.85 }
          }
        />
      </svg>
    </div>
  );
}
