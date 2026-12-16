"use client";

import dynamic from "next/dynamic";
import { MotionConfig } from "motion/react";

/**
 * Lazy site chrome for the root not-found page only. Next ships the root
 * not-found with every route, /preview/* included, so a static import there
 * would send the navbar to the preview iframes. Pages get it statically from
 * app/(site)/layout.tsx.
 */
export const LazySiteChrome = dynamic(() => import("./site-chrome"));

export default function Provider({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
