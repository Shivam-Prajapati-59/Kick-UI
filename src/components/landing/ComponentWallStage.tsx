"use client";

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { useInView } from "motion/react";
import { VideoPreview } from "@/components/catalog/VideoPreview";
import { previewVideos } from "@/generated/preview-videos";
import { cn } from "@/lib/utils";
import { wallVideos } from "./wall-videos";

const COLUMNS = 54;
const ROWS = 6;
const LOOP_MS = 162_000;
/** The wall opens with Folder Card in the middle. */
const FIRST_COLUMN = 31;

/**
 * Every box: slug, first column, first row, columns wide, rows tall. Together
 * they fill the ring exactly, so moving one means moving its neighbours. Some
 * come twice, far enough apart that both are never on screen.
 */
const BOXES: [string, number, number, number, number][] = [
  ["wallet-card", 0, 0, 2, 3],
  ["bridge-hero", 0, 3, 3, 3],
  ["card-stack", 2, 0, 4, 2],
  ["text-focus", 2, 2, 2, 1],
  ["order-book", 3, 3, 2, 3],
  ["gel-button", 4, 2, 2, 1],
  ["nft-carousel", 5, 3, 4, 2],
  ["pill-button", 5, 5, 2, 1],
  ["trading-chart", 6, 0, 4, 3],
  ["timeframe-tabs", 7, 5, 2, 1],
  ["pill-card", 9, 3, 2, 3],
  ["holder-testimonials", 10, 0, 4, 3],
  ["snap-swap", 11, 3, 2, 3],
  ["embedded-wallet", 13, 3, 2, 3],
  ["glass-crack-button", 14, 0, 2, 1],
  ["glyph-card", 14, 1, 2, 2],
  ["route-tracker", 15, 3, 3, 2],
  ["slide-text-button", 15, 5, 2, 1],
  ["swap-panel", 16, 0, 2, 3],
  ["wave-carousel", 17, 5, 4, 1],
  ["stacked-carousel", 18, 0, 3, 2],
  ["venue-selector", 18, 2, 2, 2],
  ["scramble-text", 18, 4, 2, 1],
  ["feature-showcase", 20, 2, 2, 3],
  ["scroll-card", 21, 0, 2, 2],
  ["mag-dock", 21, 5, 2, 1],
  ["animated-list", 22, 2, 3, 3],
  ["perspective-grid", 23, 0, 4, 2],
  ["pixel-button", 23, 5, 2, 1],
  ["pixel-image", 25, 2, 3, 4],
  ["cursor-web-fluid", 27, 0, 3, 2],
  ["deposit-modal", 28, 2, 2, 2],
  ["vault-carousel", 28, 4, 4, 2],
  ["folder-card", 30, 0, 2, 3],
  ["stardust-button", 30, 3, 2, 1],
  ["curved-gallery", 32, 0, 4, 3],
  ["transaction-toast", 32, 3, 4, 3],
  ["order-book", 36, 0, 2, 3],
  ["trading-chart", 36, 3, 4, 3],
  ["holder-testimonials", 38, 0, 4, 3],
  ["embedded-wallet", 40, 3, 2, 3],
  ["stacked-carousel", 42, 0, 3, 2],
  ["connect-wallet", 42, 2, 2, 3],
  ["scramble-text", 42, 5, 2, 1],
  ["route-tracker", 44, 2, 3, 2],
  ["perspective-grid", 44, 4, 4, 2],
  ["glass-crack-button", 45, 0, 2, 1],
  ["mag-dock", 45, 1, 2, 1],
  ["pixel-image", 47, 0, 3, 4],
  ["pixel-button", 48, 4, 2, 1],
  ["wave-carousel", 48, 5, 4, 1],
  ["swap-panel", 50, 0, 2, 3],
  ["vault-carousel", 50, 3, 4, 2],
  ["feature-showcase", 52, 0, 2, 3],
  ["stardust-button", 52, 5, 2, 1],
];

/** The second box of a component: screen readers and Tab skip it. */
const isRepeat = (index: number) =>
  BOXES.findIndex(([slug]) => slug === BOXES[index][0]) < index;

const angleOf = (column: number) => (column / COLUMNS) * 360;

/** Sizes are shares of `--wall-unit`, so the wall scales as one. */
const size = (share: number) => `calc(var(--wall-unit) * ${share.toFixed(4)})`;
const GAP = 0.015;
const ROW = 0.156;
/** The ring's radius: more columns make it wider, not its boxes. */
const RADIUS = COLUMNS / 32;

/** A flat box whose left and right edges both touch the ring. */
function boxStyle(
  column: number,
  row: number,
  columns: number,
  rows: number,
): CSSProperties {
  const half = (columns / COLUMNS) * Math.PI;
  const width = size(2 * RADIUS * Math.sin(half) - GAP);
  return {
    top: size(row * ROW),
    left: `calc(${width} / -2)`,
    width,
    height: size(rows * ROW - GAP),
    transform: `rotateY(${angleOf(column + columns / 2)}deg) translateZ(${size(RADIUS * Math.cos(half))})`,
  };
}

/** Which part of a video its box shows, where the middle is not the best. */
const FOCUS: Record<string, string> = {
  "wave-carousel": "**:object-[50%_19%]",
  "scroll-card": "**:object-left",
};

/** Plays the component's recording near the middle of the wall, or on hover. */
function Preview({ slug, playing }: { slug: string; playing: boolean }) {
  const own = wallVideos[slug];
  return (
    <div className={cn("absolute inset-0", FOCUS[slug])}>
      <VideoPreview
        slug={own ? "wall" : slug}
        title=""
        video={own ?? previewVideos[slug]}
        playing={playing}
      />
    </div>
  );
}

const REDUCED = "(prefers-reduced-motion: reduce)";
const watchReduced = (onChange: () => void) => {
  const query = window.matchMedia(REDUCED);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};

export default function ComponentWallStage({
  titles,
}: {
  /** Component titles by slug. */
  titles: Record<string, string>;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const turn = useRef<Animation>(null);
  const speed = useRef(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  // The column in the middle, and how many beside it play (0 until measured).
  const [front, setFront] = useState(FIRST_COLUMN);
  const [reach, setReach] = useState(0);
  const reduced = useSyncExternalStore(
    watchReduced,
    () => window.matchMedia(REDUCED).matches,
    () => false,
  );
  const inView = useInView(stageRef);
  const cruise = inView && !hovered && !focused && !reduced ? 1 : 0;

  // The browser plays the turning itself, so it stays smooth on slow phones.
  useEffect(() => {
    const animation = ringRef.current!.animate(
      { transform: ["rotateY(0deg)", "rotateY(-360deg)"] },
      { duration: LOOP_MS, iterations: Infinity },
    );
    animation.pause();
    animation.currentTime = (FIRST_COLUMN / COLUMNS) * LOOP_MS;
    turn.current = animation;
    speed.current = 0;
    return () => animation.cancel();
  }, []);

  // The faded sides stay still, so only a few videos ever play at once.
  useEffect(() => {
    if (!inView) return;
    const check = () => {
      const column = (Number(turn.current!.currentTime) / LOOP_MS) * COLUMNS;
      setFront(Math.round(column) % COLUMNS);
      setReach(window.innerWidth < 768 ? 0.5 : 2.5);
    };
    const first = setTimeout(check, 100);
    const timer = setInterval(check, LOOP_MS / COLUMNS / 2);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [inView]);

  // Runs only while the wall changes speed.
  useEffect(() => {
    const animation = turn.current!;
    if (speed.current === cruise) return;
    animation.pause();
    let last = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const elapsed = Math.min(Math.max(now - last, 0), 50);
      last = now;
      const next =
        speed.current +
        (cruise - speed.current) * (1 - Math.exp(-elapsed / 160));
      speed.current = Math.abs(cruise - next) < 0.02 ? cruise : next;
      animation.currentTime =
        Number(animation.currentTime) + elapsed * speed.current;
      if (speed.current !== cruise) frame = requestAnimationFrame(step);
      else if (cruise === 1) animation.play();
    });
    return () => cancelAnimationFrame(frame);
  }, [cruise]);

  return (
    <div
      ref={stageRef}
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") setHovered(true);
      }}
      onPointerLeave={() => setHovered(false)}
      onBlur={() => setFocused(false)}
      // Boxes melt away before they turn side-on. The size follows the screen's
      // height, so the title, the wall and the button fit in one view.
      className="group/wall relative mx-auto my-3 w-[min(100%,calc(var(--wall-unit)*2.65))] overflow-x-clip mask-[linear-gradient(to_right,transparent,rgb(0_0_0/0.22)_4%,rgb(0_0_0/0.68)_10%,rgb(0_0_0/0.92)_16%,black_23%,black_77%,rgb(0_0_0/0.92)_84%,rgb(0_0_0/0.68)_90%,rgb(0_0_0/0.22)_96%,transparent)] py-6 [--wall-unit-max:440px] [--wall-unit:clamp(320px,(100svh-18rem)*1.07,var(--wall-unit-max))] md:[--wall-unit-max:620px] lg:[--wall-unit-max:800px] 2xl:[--wall-unit-max:1200px]"
    >
      <div style={{ height: size(ROWS * ROW - GAP), perspective: size(5.5) }}>
        <div
          className="h-full transform-3d"
          style={{ transform: `translateZ(${size(-RADIUS)})` }}
        >
          <div
            ref={ringRef}
            className="relative left-1/2 h-full w-0 will-change-transform transform-3d"
            style={{ transform: `rotateY(${-angleOf(FIRST_COLUMN)}deg)` }}
          >
            {BOXES.map(([slug, column, row, columns, rows], index) => {
              const repeat = isRepeat(index);
              const turned = Math.abs(column + columns / 2 - front);
              const away = Math.min(turned, COLUMNS - turned);
              return (
                <Link
                  key={column + slug}
                  href={`/components/${slug}`}
                  prefetch={false}
                  aria-label={titles[slug]}
                  aria-hidden={repeat || undefined}
                  tabIndex={repeat ? -1 : undefined}
                  draggable={false}
                  data-tile
                  onFocus={(event) => {
                    if (!event.currentTarget.matches(":focus-visible")) return;
                    setFocused(true);
                    // Brings the box to the front, wherever it was on the ring.
                    turn.current!.currentTime =
                      ((column + columns / 2) / COLUMNS) * LOOP_MS;
                  }}
                  className="group absolute rounded-[calc(var(--wall-unit)*0.022)] outline-none backface-hidden"
                  style={boxStyle(column, row, columns, rows)}
                >
                  <div className="bg-background group-focus-visible:outline-ring absolute inset-0 overflow-hidden rounded-[inherit] transition-[scale] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-focus-visible:outline-2 group-focus-visible:-outline-offset-2 motion-safe:group-hover:scale-[1.03] motion-safe:group-active:scale-100 motion-safe:group-active:duration-100">
                    <Preview
                      // Behind the ring it starts over, which frees its video.
                      key={away < COLUMNS / 4 ? "near" : "far"}
                      slug={slug}
                      playing={
                        inView &&
                        !reduced &&
                        reach > 0 &&
                        away - columns / 2 < reach
                      }
                    />
                    <span className="pointer-events-none absolute inset-0 rounded-[inherit] inset-ring inset-ring-black/10 dark:inset-ring-white/12" />
                    {/* Spotlight: hovering one box dims all the others. */}
                    <span className="bg-background pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-200 [@media(hover:hover)]:group-has-[[data-tile]:hover]/wall:group-[:not(:hover)]:opacity-55" />
                    <span
                      className="bg-background text-foreground pointer-events-none absolute inset-x-0 mx-auto flex w-fit items-center gap-0.5 rounded-full py-0.5 pr-1.5 pl-2.5 text-[clamp(12px,calc(var(--wall-unit)*0.02),14px)] leading-[1.4] font-medium whitespace-nowrap opacity-0 shadow-sm inset-ring inset-ring-black/10 transition-[opacity,translate,scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:translate-y-0 group-hover:scale-100 group-hover:opacity-100 group-hover:duration-200 group-focus-visible:translate-y-0 group-focus-visible:scale-100 group-focus-visible:opacity-100 group-focus-visible:duration-0 motion-safe:translate-y-2 motion-safe:scale-95 dark:inset-ring-white/15"
                      // One-row boxes have less room under the component.
                      style={{
                        bottom:
                          rows === 1
                            ? "calc(var(--wall-unit) * 0.025 - 7px)"
                            : size(0.034),
                      }}
                    >
                      {titles[slug]}
                      {/* The arrow slides up from its corner, just after the name. */}
                      <span className="overflow-hidden">
                        <ArrowUpRight className="size-[1.1em] transition-[translate] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:translate-0 group-hover:delay-75 group-hover:duration-250 group-focus-visible:translate-0 group-focus-visible:duration-0 motion-safe:-translate-x-full motion-safe:translate-y-full" />
                      </span>
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
