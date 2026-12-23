"use client";

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type FocusEvent,
  type ReactNode,
} from "react";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

export type CurvedGallerySize = "small" | "wide" | "tall" | "large";

export type CurvedGalleryItem = {
  /** Name on the badge, and the link or image label. */
  title: string;
  /** Image URL. */
  image?: string;
  /** Any content instead of an image, such as a video. */
  content?: ReactNode;
  /** When set, the box is a link. */
  href?: string;
  /** Preferred box size. The gallery mixes sizes when you leave it out. */
  size?: CurvedGallerySize;
  /** How the image fills its box. Defaults to "cover". */
  fit?: "cover" | "contain";
  /** CSS color behind the image. Defaults to var(--card). */
  background?: string;
};

export type CurvedGalleryProps = {
  /** Up to 48 items. Fewer items repeat until the ring is full. */
  items: CurvedGalleryItem[];
  /** Seconds for one full turn. Defaults to 90. */
  duration?: number;
  /** Largest ring radius in px; it shrinks with its container. Defaults to 640. */
  radius?: number;
  /** Stops the turning, for a pause button of your own. */
  paused?: boolean;
  /** Additional classes for the root, merged with cn. */
  className?: string;
};

const COLUMNS = 16;
const ROWS = 6;

/** Box shapes as [columns, rows]. The first one that fits is used. */
const SHAPES: Record<CurvedGallerySize, [number, number][]> = {
  small: [[1, 2]],
  wide: [
    [2, 2],
    [2, 3],
  ],
  tall: [
    [1, 4],
    [1, 3],
  ],
  large: [
    [2, 4],
    [2, 3],
  ],
};
const FALLBACK: [number, number][] = [
  [1, 3],
  [1, 2],
  [1, 4],
];
const MIX: CurvedGallerySize[] = [
  "large",
  "small",
  "tall",
  "small",
  "wide",
  "large",
  "tall",
  "small",
  "wide",
];

type Box = {
  item: number;
  copy: boolean;
  column: number;
  row: number;
  columns: number;
  rows: number;
};

/** Lengths of the free runs in one column of the grid. */
const freeRuns = (cells: boolean[]) =>
  cells
    .map((used) => (used ? "x" : "."))
    .join("")
    .split("x")
    .map((run) => run.length);

/**
 * Tiles the whole ring with no gaps, column by column. A box is only placed
 * when it leaves no single free row (nothing would fit there) and enough room
 * for the items still waiting; items repeat once all of them are placed.
 */
function packGallery(sizes: (CurvedGallerySize | undefined)[]): Box[] {
  const boxes: Box[] = [];
  if (sizes.length === 0) return boxes;
  let grid = Array.from({ length: COLUMNS }, () =>
    Array<boolean>(ROWS).fill(false),
  );

  for (let column = 0; column < COLUMNS; column++) {
    let row: number;
    while ((row = grid[column].indexOf(false)) !== -1) {
      const index = boxes.length;
      const size = sizes[index % sizes.length] ?? MIX[index % MIX.length];
      const waiting = sizes.length - index - 1;

      for (const [columns, rows] of [...SHAPES[size], ...FALLBACK]) {
        const cells = grid.slice(column, column + columns);
        const free = cells.every((cell) =>
          Array.from({ length: rows }, (_, i) => cell[row + i]).every(
            (used) => used === false,
          ),
        );
        if (cells.length < columns || !free) continue;

        const next = grid.map((cell, c) =>
          c >= column && c < column + columns
            ? cell.map((used, r) => used || (r >= row && r < row + rows))
            : cell,
        );
        const runs = next.flatMap(freeRuns);
        const room = runs.reduce((sum, run) => sum + Math.floor(run / 2), 0);
        if (runs.includes(1) || room < waiting) continue;

        grid = next;
        boxes.push({
          item: index % sizes.length,
          copy: index >= sizes.length,
          column,
          row,
          columns,
          rows,
        });
        break;
      }
      if (boxes.length === index) return boxes;
    }
  }
  return boxes;
}

const angleOf = (column: number) => (column / COLUMNS) * 360;

/** Sizes are shares of the ring's radius, so the gallery scales as one. */
const share = (value: number) =>
  `calc(var(--gallery-radius) * ${value.toFixed(4)})`;
const GAP = 0.015;
const ROW = 0.156;

/** A flat box whose left and right edges both touch the ring. */
function boxStyle({ column, row, columns, rows }: Box): CSSProperties {
  const half = (columns / COLUMNS) * Math.PI;
  const width = share(2 * Math.sin(half) - GAP);
  return {
    top: share(row * ROW),
    left: `calc(${width} / -2)`,
    width,
    height: share(rows * ROW - GAP),
    transform: `rotateY(${angleOf(column + columns / 2)}deg) translateZ(${share(Math.cos(half))})`,
  };
}

const REDUCED = "(prefers-reduced-motion: reduce)";
const watchReduced = (onChange: () => void) => {
  const query = window.matchMedia(REDUCED);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};

/**
 * A slowly turning 3D wall of images in mixed sizes, with no gaps. Hovering or
 * focusing a box stops the wall, dims the others and shows the box's name.
 */
export default function CurvedGallery({
  items,
  duration = 90,
  radius = 640,
  paused = false,
  className,
}: CurvedGalleryProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const turn = useRef<Animation>(null);
  const speed = useRef(0);
  const [inView, setInView] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const reduced = useSyncExternalStore(
    watchReduced,
    () => window.matchMedia(REDUCED).matches,
    () => false,
  );
  const boxes = packGallery(items.map((item) => item.size));
  // The first item starts in the middle.
  const first = (boxes[0]?.columns ?? 0) / 2;
  const cruise = inView && !hovered && !focused && !paused && !reduced ? 1 : 0;

  useEffect(() => {
    const observer = new IntersectionObserver((entries) =>
      setInView(entries[entries.length - 1].isIntersecting),
    );
    observer.observe(rootRef.current!);
    return () => observer.disconnect();
  }, []);

  // The browser plays the turning itself, so it stays smooth on slow phones.
  useEffect(() => {
    const loop = duration * 1000;
    const animation = ringRef.current!.animate(
      { transform: ["rotateY(0deg)", "rotateY(-360deg)"] },
      { duration: loop, iterations: Infinity },
    );
    animation.pause();
    animation.currentTime = (first / COLUMNS) * loop;
    turn.current = animation;
    speed.current = 0;
    return () => animation.cancel();
  }, [duration, first]);

  // Runs only while the ring changes speed.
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
  }, [cruise, duration, first]);

  return (
    <div
      ref={rootRef}
      className={cn("@container w-full overflow-x-clip", className)}
    >
      <div
        onPointerEnter={(event) => {
          if (event.pointerType === "mouse") setHovered(true);
        }}
        onPointerLeave={() => setHovered(false)}
        onBlur={() => setFocused(false)}
        style={
          {
            "--gallery-radius": `clamp(min(400px, ${radius}px), 70cqw, ${radius}px)`,
          } as CSSProperties
        }
        // Boxes fade out before they turn side-on.
        className="group/gallery relative mx-auto w-[min(100%,calc(var(--gallery-radius)*1.42))] overflow-x-clip mask-[linear-gradient(to_right,transparent,rgb(0_0_0/0.18)_6%,rgb(0_0_0/0.6)_14%,rgb(0_0_0/0.88)_20%,rgb(0_0_0/0.97)_25%,black_31%,black_69%,rgb(0_0_0/0.97)_75%,rgb(0_0_0/0.88)_80%,rgb(0_0_0/0.6)_86%,rgb(0_0_0/0.18)_94%,transparent)] py-6"
      >
        <div
          style={{ height: share(ROWS * ROW - GAP), perspective: share(2.25) }}
        >
          <div
            className="h-full transform-3d"
            style={{ transform: `translateZ(${share(-1)})` }}
          >
            <div
              ref={ringRef}
              className="relative left-1/2 h-full w-0 will-change-transform transform-3d"
              style={{ transform: `rotateY(${-angleOf(first)}deg)` }}
            >
              {boxes.map((box, index) => {
                const { title, image, content, href, fit, background } =
                  items[box.item];
                const Tag = href ? "a" : "div";
                return (
                  <Tag
                    key={index}
                    data-gallery-box
                    {...(href && {
                      href,
                      "aria-label": title,
                      tabIndex: box.copy ? -1 : undefined,
                      draggable: false,
                      onFocus: (event: FocusEvent) => {
                        if (!event.currentTarget.matches(":focus-visible"))
                          return;
                        setFocused(true);
                        // Brings the box to the front, wherever it was.
                        turn.current!.currentTime =
                          ((box.column + box.columns / 2) / COLUMNS) *
                          duration *
                          1000;
                      },
                    })}
                    aria-hidden={box.copy || undefined}
                    className="group absolute rounded-[calc(var(--gallery-radius)*0.022)] outline-none backface-hidden"
                    style={boxStyle(box)}
                  >
                    <div
                      className="bg-card group-focus-visible:outline-ring absolute inset-0 overflow-hidden rounded-[inherit] transition-[scale,opacity] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-focus-visible:outline-2 group-focus-visible:-outline-offset-2 motion-safe:group-hover:scale-[1.03] motion-safe:group-active:scale-100 motion-safe:group-active:duration-100 [@media(hover:hover)]:group-has-[[data-gallery-box]:hover]/gallery:group-not-[&:hover]:opacity-45"
                      style={{ background }}
                    >
                      {content ?? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={image}
                          alt={href ? "" : title}
                          loading="lazy"
                          decoding="async"
                          draggable={false}
                          className={cn(
                            "size-full",
                            fit === "contain"
                              ? "object-contain"
                              : "object-cover",
                          )}
                        />
                      )}
                      <span className="pointer-events-none absolute inset-0 rounded-[inherit] inset-ring inset-ring-black/10 dark:inset-ring-white/12" />
                      <span
                        aria-hidden="true"
                        className="bg-background text-foreground pointer-events-none absolute inset-x-0 bottom-[calc(var(--gallery-radius)*0.03)] mx-auto flex w-fit max-w-[90%] items-center gap-0.5 rounded-full px-2.5 py-0.5 text-[clamp(12px,calc(var(--gallery-radius)*0.02),14px)] leading-[1.4] font-medium whitespace-nowrap opacity-0 shadow-sm inset-ring inset-ring-black/10 transition-[opacity,translate,scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:translate-y-0 group-hover:scale-100 group-hover:opacity-100 group-hover:duration-200 group-focus-visible:translate-y-0 group-focus-visible:scale-100 group-focus-visible:opacity-100 group-focus-visible:duration-0 motion-safe:translate-y-2 motion-safe:scale-95 dark:inset-ring-white/15"
                      >
                        <span className="truncate">{title}</span>
                        {href && (
                          // The arrow slides up from its corner, just after the name.
                          <span className="-mr-1 shrink-0 overflow-hidden">
                            <ArrowUpRight className="size-[1.1em] transition-[translate] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:translate-0 group-hover:delay-75 group-hover:duration-250 group-focus-visible:translate-0 group-focus-visible:duration-0 motion-safe:-translate-x-full motion-safe:translate-y-full" />
                          </span>
                        )}
                      </span>
                    </div>
                  </Tag>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
