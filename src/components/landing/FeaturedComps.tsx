"use client";

import * as React from "react";
import { useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { KickButton } from "../custom/KickButton";
const StackedCarouselDemo = dynamic(() => import("@/demos/stacked-carousel"));
const AnimatedListDemo = dynamic(() => import("@/demos/animated-list"));

const ScrambleText = dynamic(
  () => import("@registry/new-york/components/scramble-text/scramble-text"),
);
const CardStack = dynamic(
  () => import("@registry/new-york/components/card-stack/card-stack"),
);
const PixelImage = dynamic(
  () => import("@registry/new-york/components/pixel-image/pixel-image"),
);
const SlideTextButton = dynamic(
  () =>
    import("@registry/new-york/components/slide-text-button/slide-text-button"),
);
const PillCard = dynamic(
  () => import("@registry/new-york/components/pill-card/pill-card"),
);

interface Box {
  /** Label — mirrors the source class name (div1, div2, div4, ...). */
  id: number;
  /** Grid placement in 1-based line numbers. */
  place: string;
  /** Token-only colour so each box reads as distinct in a screenshot. */
  color: string;
  /** Optional live component — renders in place of the number when set. */
  content?: React.ReactNode;
  /** Keep the outer frame (border + card surface) around live content. */
  framed?: boolean;
}

/**
 * 12 columns × 9 rows, 8px gaps. Tracks end exactly where content ends
 * (line 10) — no dead rows inside the background card.
 *
 * Wherever the source CSS sets an explicit start line this uses explicit
 * `col-start`/`col-end` instead of `col-span-*`: `col-span-*` emits the
 * `grid-column` shorthand, which also sets the start line, so mixing it with
 * `col-start-*` makes the result depend on stylesheet order rather than
 * authoring order. Boxes 1 and 10 are auto-placed in the source and have no
 * explicit start line, so they keep `col-span-*` with nothing to collide with.
 */

// Local placeholder art — CardStack's own defaults point at coingecko.
const stackItems = [
  {
    id: 1,
    name: "USDT",
    image: "https://assets.coingecko.com/coins/images/325/large/Tether.png",
    position: { x: -300, y: 12, rotate: -10 },
  },
  {
    id: 2,
    name: "BNB",
    image:
      "https://assets.coingecko.com/coins/images/825/large/bnb-icon2_2x.png",
    position: { x: -180, y: -20, rotate: -6 },
  },
  {
    id: 3,
    name: "USDC",
    image: "https://assets.coingecko.com/coins/images/6319/large/usdc.png",
    position: { x: -60, y: 0, rotate: -2 },
  },
  {
    id: 4,
    name: "Solana",
    image: "https://assets.coingecko.com/coins/images/4128/large/solana.png",
    position: { x: 60, y: 0, rotate: 2 },
  },
  {
    id: 5,
    name: "Ethereum",
    image: "https://assets.coingecko.com/coins/images/279/large/ethereum.png",
    position: { x: 180, y: 4, rotate: 6 },
  },
  {
    id: 6,
    name: "Bitcoin",
    image: "https://assets.coingecko.com/coins/images/1/large/bitcoin.png",
    position: { x: 300, y: -5, rotate: 10 },
  },
];

const boxes: Box[] = [
  {
    id: 1,
    place: "col-span-4 row-span-5",
    color: "border-primary/40 bg-primary/15 text-primary",
    content: (
      <PixelImage
        defaultImage="/assets/trafalgar.jpg"
        hoverImage="/assets/trafalgar1.jpg"
        className="max-h-[460px] w-full max-w-[460px]"
      />
    ),
  },
  {
    id: 2,
    place: "col-start-5 col-end-13 row-span-3",
    color: "border-info/40 bg-info/15 text-info",
    framed: false,
    content: <CardStack items={stackItems} />,
  },
  {
    id: 3,
    place: "col-start-5 col-end-7 row-start-4 row-end-6",
    color: "border-warning/40 bg-warning/15 text-warning",
    framed: false,
    content: (
      <div className="flex w-full justify-center">
        <div className="-translate-x-4.5">
          <div className="scale-[2.25]">
            <SlideTextButton />
          </div>
        </div>
      </div>
    ),
  },
  {
    id: 7,
    place: "col-start-6 col-end-9 row-start-4 row-end-6",
    color: "border-warning/40 bg-warning/15 text-warning",
    framed: false,
    content: (
      <div className="flex w-full justify-start">
        <div className="translate-x-20 2xl:translate-x-27">
          <ScrambleText text="# Web3 " className="text-7xl font-bold" />
        </div>
      </div>
    ),
  },
  {
    id: 6,
    place: "col-start-8 col-end-13 row-start-4 row-end-10",
    color: "border-success/40 bg-success/15 text-success",
    framed: false,
    content: (
      <div className="translate-x-15 -translate-y-15">
        <AnimatedListDemo />
      </div>
    ),
  },
  {
    id: 4,
    place: "col-start-1 col-end-6 row-start-6 row-end-8",
    color: "border-destructive/40 bg-destructive/15 text-destructive",
    framed: false,
    content: <StackedCarouselDemo />,
  },
  {
    id: 5,
    place: "col-start-5 col-end-9 row-start-5 row-end-10",
    color: "border-accent-foreground/40 bg-accent text-accent-foreground",
    content: (
      <div className="mt-35 scale-95 pl-8">
        <PillCard />
      </div>
    ),
  },
];

/**
 * Interior dashed separators for the collage grid.
 *
 * Static dashed line with optional edge fade via CSS mask (no animation).
 * `borderClass` is the literal border side ("border-l" or "border-t")
 * so Tailwind can see and generate it.
 *
 * `fadeFrom` controls where the line melts into the background along its
 * own axis: "start" = top (vertical) / left (horizontal), "end" = bottom
 * (vertical) / right (horizontal), "both" = fades in from both ends and
 * is solid across the middle. Omitted ("none") = fully visible, no mask —
 * used by the centre lines, which should not fade at all.
 */
type FadeFrom = "none" | "start" | "end" | "both";

const FADE_MASKS: {
  "border-l": Record<Exclude<FadeFrom, "none">, string>;
  "border-t": Record<Exclude<FadeFrom, "none">, string>;
} = {
  "border-l": {
    start: "linear-gradient(to bottom, transparent, black 40%)",
    end: "linear-gradient(to top, transparent, black 40%)",
    both: "linear-gradient(to bottom, transparent, black 40%, black 60%, transparent)",
  },
  "border-t": {
    start: "linear-gradient(to right, transparent, black 40%)",
    end: "linear-gradient(to left, transparent, black 40%)",
    both: "linear-gradient(to right, transparent, black 40%, black 60%, transparent)",
  },
};

const DashedSeparator = ({
  borderClass,
  className,
  fadeFrom = "none",
}: {
  borderClass: "border-l" | "border-t";
  className: string;
  fadeFrom?: FadeFrom;
}) => {
  const mask =
    fadeFrom === "none" ? undefined : FADE_MASKS[borderClass][fadeFrom];

  return (
    <div
      aria-hidden
      style={mask ? { maskImage: mask, WebkitMaskImage: mask } : undefined}
      className={cn(
        "border-primary/40 pointer-events-none absolute border-dashed",
        borderClass,
        className,
      )}
    />
  );
};

const subscribeMinWidth1440 = (cb: () => void) => {
  const mq = window.matchMedia("(min-width: 1440px)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};
const getMinWidth1440 = () => window.matchMedia("(min-width: 1440px)").matches;
const getMinWidth1440Server = () => false;

const FeaturedComps = () => {
  const isLarge = useSyncExternalStore(
    subscribeMinWidth1440,
    getMinWidth1440,
    getMinWidth1440Server,
  );
  // The section's layout is server-rendered (and CSS-hidden below 1440px) so
  // nothing shifts after hydration; only the demos mount, on large screens,
  // which keeps their code off smaller devices.
  return (
    <section className="hidden pb-12 min-[1440px]:block">
      {/* Section header */}
      <div className="mx-auto px-4 text-left">
        <h2 className="mt-2 max-w-3xl text-3xl leading-tight font-medium md:text-5xl lg:text-6xl">
          Featured Components
        </h2>

        <p className="text-muted-foreground mt-4 max-w-2xl text-base md:text-lg">
          Try the newest interactive effects. Every preview below is the real
          component — hover, focus, and tap it, then copy the source.
        </p>
      </div>

      {/* Placement grid: 12 columns × 10 rows, 8px gaps */}
      <div className="relative mx-auto mt-2 max-w-full">
        <div className="bg-background relative grid h-[1060px] grid-cols-12 grid-rows-9 gap-2 rounded-2xl pb-6">
          {boxes.map((box) => (
            <div
              key={box.id}
              className={cn(
                `${box.place} flex items-center justify-center overflow-hidden rounded-xl`,
                box.content
                  ? box.framed
                    ? "border-border border"
                    : "bg-transparent"
                  : `border ${box.color} text-lg font-semibold tabular-nums md:text-2xl`,
              )}
            >
              {box.content ? (isLarge ? box.content : null) : box.id}
            </div>
          ))}
          {/* Interior dashed separators — inset so they never touch the outer border. */}
          {/* 1. Centre vertical: between box 1 (cols 1-4) and box 2 (cols 5-12) */}
          <DashedSeparator
            borderClass="border-l"
            fadeFrom="start"
            className="top-[3%] bottom-[46%] left-[33.1%]"
          />
          {/* 2. Top horizontal: below CardStack, above slide-text / scramble row (touches the right grid edge → fades from the right) */}
          <DashedSeparator
            borderClass="border-t"
            fadeFrom="end"
            className="top-[32.5%] right-[1%] left-[33.1%]"
          />
          {/* 3. Middle vertical: between slide-text + scramble cluster and AnimatedList (touches the bottom grid edge → fades from the bottom) */}
          <DashedSeparator
            borderClass="border-l"
            fadeFrom="end"
            className="top-[32.5%] bottom-[3%] left-[66.4%]"
          />
          {/* 4. Mid horizontal: above StackedCarousel / PillCard (touches the left grid edge → fades from the left) */}
          <DashedSeparator
            borderClass="border-t"
            fadeFrom="start"
            className="right-[33.7%] bottom-[46%] left-[1%]"
          />
        </div>
        {/* Line between Stacked Carousel and Pill Card (touches the bottom grid edge → fades from the bottom) */}
        <DashedSeparator
          borderClass="border-l"
          fadeFrom="end"
          className="top-[54.1%] bottom-[3%] left-[36.1%]"
        />

        {/* Line between SlideText and ScrambleText */}
        <DashedSeparator
          borderClass="border-l"
          className="top-[32.7%] bottom-[46%] left-[47%]"
        />
      </div>

      {/* Section footer — link to full catalog */}
      <div className="mt-10 flex justify-center">
        <KickButton asChild size="lg">
          <Link href="/components">
            View all components
            <ArrowUpRight />
          </Link>
        </KickButton>
      </div>
    </section>
  );
};

export default FeaturedComps;
