"use client";

import type { CSSProperties } from "react";
import { MotionConfig } from "motion/react";
import { Faq } from "./sections/faq";
import { Features } from "./sections/features";
import { Fees } from "./sections/fees";
import { Footer } from "./sections/footer";
import { Hero } from "./sections/hero";
import { HowItWorks } from "./sections/how-it-works";
import { Metrics } from "./sections/metrics";
import { Nav } from "./sections/nav";
import { Statement } from "./sections/statement";
import { Ticker } from "./sections/ticker";
import { Traders } from "./sections/traders";
import { Vaults } from "./sections/vaults";

// Change these three lines to rebrand the template. Everything else reads
// shadcn tokens, so light and dark mode keep working.
const themeVars = {
  "--halyard-accent": "#5767ff",
  "--halyard-long": "oklch(0.56 0.16 152)",
  "--halyard-short": "oklch(0.56 0.2 25)",
} as CSSProperties;

// Ruler ticks: a short mark every 24px, a longer one every 120px.
const rulerStyle: CSSProperties = {
  backgroundImage:
    "linear-gradient(to bottom, var(--border) 0 1px, transparent 1px), linear-gradient(to bottom, var(--border) 0 1px, transparent 1px)",
  backgroundSize: "5px 24px, 9px 120px",
  backgroundRepeat: "repeat-y",
};

export default function PerpsLanding() {
  return (
    <MotionConfig reducedMotion="user">
      <div
        id="top"
        style={themeVars}
        className="bg-background text-foreground relative min-h-screen w-full overflow-x-clip"
      >
        <div className="border-border relative mx-auto w-full max-w-[82rem] border-x">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 z-0 w-2"
            style={rulerStyle}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 z-0 w-2"
            style={rulerStyle}
          />

          <Nav />
          <main>
            <Hero />
            <Ticker />
            <HowItWorks />
            <Features />
            <Statement />
            <Metrics />
            <Vaults />
            <Traders />
            <Fees />
            <Faq />
          </main>
          <Footer />
        </div>
      </div>
    </MotionConfig>
  );
}
