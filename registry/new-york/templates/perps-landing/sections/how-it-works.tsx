"use client";

import { useEffect, useRef, useState } from "react";
import {
  motion,
  useMotionValue,
  useMotionValueEvent,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from "motion/react";
import { cn } from "@/lib/utils";
import { layers } from "../data";
import { IsoBox, iso, sortBoxes, type IsoBoxSpec } from "../iso";
import {
  Chip,
  Display,
  Reveal,
  Section,
  SectionTab,
  useReducedMotion,
} from "../primitives";

const SCALE = 26;
const PLATE = 6;
const GAP = 2.6;
// Below GAP * SCALE * 0.35 so a lifted plate never touches the one above it.
const LIFT = SCALE * 0.5;
const SPRING = { type: "spring" as const, bounce: 0, duration: 0.45 };

// What sits on each plate, in plate-local units. Order matches `layers`.
const props: Omit<IsoBoxSpec, "z" | "tone">[][] = [
  // Collateral: three stacked balances
  [
    { x: 1, y: 1, w: 1.4, d: 1.4, h: 0.5 },
    { x: 1, y: 3.2, w: 1.4, d: 1.4, h: 1.0 },
    { x: 3.4, y: 2, w: 1.4, d: 1.4, h: 1.5 },
  ],
  // Matching: two rows of order ticks meeting in the middle
  [0.6, 1.4, 2.2, 3.4, 4.2, 5.0].map((x, i) => ({
    x,
    y: i < 3 ? 1 : 3.6,
    w: 0.5,
    d: 1.4,
    h: 0.4 + (i % 3) * 0.35,
  })),
  // Risk: a wall around a small core
  [
    { x: 0.6, y: 0.6, w: 4.8, d: 0.4, h: 1.2 },
    { x: 0.6, y: 1.0, w: 0.4, d: 4.4, h: 1.2 },
    { x: 2.6, y: 2.6, w: 1.2, d: 1.2, h: 0.8 },
  ],
  // Yield layer: one big vault
  [{ x: 1.4, y: 1.4, w: 3.2, d: 3.2, h: 1.6 }],
];

type Plate = {
  paper: IsoBoxSpec[];
  accent: IsoBoxSpec[];
  label: readonly [number, number];
};

function buildScene(): Plate[] {
  return layers.map((_, i) => {
    const z = i * GAP;
    const base: IsoBoxSpec = { x: 0, y: 0, z, w: PLATE, d: PLATE, h: 0.3 };
    // Layers added in data.ts beyond these props reuse them in turn.
    const items = props[i % props.length].map((p) => ({ ...p, z: z + 0.3 }));
    const stack = (
      plateTone: IsoBoxSpec["tone"],
      propTone: IsoBoxSpec["tone"],
    ) =>
      sortBoxes([
        { ...base, tone: plateTone },
        ...items.map((p) => ({ ...p, tone: propTone })),
      ]);
    return {
      paper: stack("paper", "paper"),
      accent: stack("paper", "accent"),
      label: iso(0, PLATE, z, SCALE),
    };
  });
}

export function HowItWorks() {
  const reduce = useReducedMotion();
  const [active, setActive] = useState(0);
  // null during SSR/first paint so the desktop scene renders without a flash.
  const [compact, setCompact] = useState<boolean | null>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ["start start", "end end"],
  });
  // Same feel as the Scroll Card component: rows follow the scroll through a
  // critically damped spring instead of jumping with every wheel tick.
  const smooth = useSpring(scrollYProgress, {
    stiffness: 320,
    damping: 42,
    mass: 0.7,
    restDelta: 0.0005,
  });

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const sync = () => setCompact(!mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const scrollDriven = compact === false && !reduce;
  const allBuilt = reduce || compact === true;
  const transition = reduce ? { duration: 0 } : SPRING;

  useMotionValueEvent(scrollYProgress, "change", (progress) => {
    if (!scrollDriven) return;
    setActive(Math.round(progress * (layers.length - 1)));
  });

  const scene = buildScene();
  const builtCount = allBuilt ? layers.length : active + 1;

  const top = iso(0, 0, (layers.length - 1) * GAP + 3, SCALE);
  const bottom = iso(PLATE, PLATE, 0, SCALE);
  const left = iso(0, PLATE, 0, SCALE);
  const right = iso(PLATE, 0, 0, SCALE);
  const vb = `${left[0] - 130} ${top[1] - 10} ${right[0] - left[0] + 150} ${bottom[1] - top[1] + 30}`;

  // In scroll mode the page position is the source of truth, so selecting a
  // layer scrolls to the point where that layer is fully open.
  const select = (index: number) => {
    const track = trackRef.current;
    if (!scrollDriven || !track) {
      setActive(index);
      return;
    }
    const top = track.getBoundingClientRect().top + window.scrollY;
    const range = track.offsetHeight - window.innerHeight;
    window.scrollTo({
      // max(1, …) keeps a single-layer list finite.
      top: top + (index / Math.max(1, layers.length - 1)) * range,
      behavior: "smooth",
    });
  };

  return (
    <Section id="how-it-works" tag="02 Stack">
      <div>
        <div className="grid gap-10 lg:grid-cols-[0.75fr_1.25fr]">
          <SectionTab index="02" label="How it works" />
          <Reveal>
            <div className="flex flex-wrap items-baseline gap-4">
              <Display
                lead="Four layers."
                rest="One book every trader and depositor can read."
              />
              <span className="text-muted-foreground font-mono text-[11px] tracking-[0.14em]">
                {String(builtCount).padStart(2, "0")} /{" "}
                {String(layers.length).padStart(2, "0")} built
              </span>
            </div>
          </Reveal>
        </div>

        <div
          ref={trackRef}
          className={cn("mt-16", scrollDriven && "lg:h-[240vh]")}
        >
          <div
            className={cn(
              "grid items-center gap-12 lg:grid-cols-[0.75fr_1.25fr]",
              scrollDriven && "lg:sticky lg:top-20",
            )}
          >
            <div className="relative">
              {scrollDriven ? (
                <div
                  aria-hidden="true"
                  className="bg-border absolute top-0 -left-4 h-full w-[2px]"
                >
                  <motion.div
                    className="h-full w-full bg-[var(--halyard-accent)]"
                    style={{ scaleY: smooth, transformOrigin: "top" }}
                  />
                </div>
              ) : null}
              <ol
                aria-label="Protocol layers"
                className="border-border border-t"
              >
                {layers.map((item, index) => (
                  <LayerRow
                    key={item.index}
                    index={index}
                    active={index === active}
                    past={index < active}
                    scrollDriven={scrollDriven}
                    progress={smooth}
                    reduce={reduce}
                    onSelect={() => select(index)}
                  />
                ))}
              </ol>
            </div>

            <svg
              viewBox={vb}
              role="img"
              aria-label={`${builtCount} of ${layers.length} layers built`}
              shapeRendering="geometricPrecision"
              className="mx-auto h-auto w-full max-w-[620px] [&_polygon]:transition-[fill] [&_polygon]:duration-300 motion-reduce:[&_polygon]:transition-none"
              style={{ overflow: "visible" }}
            >
              {/* Built layers. One solid stack per plate; group opacity
                  composites the stack as a whole, so nothing shows through. */}
              {scene.map((plate, i) => {
                const built = allBuilt || i <= active;
                const isActive = i === active;
                return (
                  <motion.g
                    key={i}
                    onClick={() => select(i)}
                    style={{ cursor: "pointer" }}
                    initial={false}
                    animate={{
                      opacity: built ? 1 : 0,
                      y: isActive ? -LIFT : built ? 0 : -LIFT * 2,
                    }}
                    transition={transition}
                  >
                    {(isActive ? plate.accent : plate.paper).map((box, j) => (
                      <IsoBox key={j} box={box} scale={SCALE} />
                    ))}
                  </motion.g>
                );
              })}

              {scene.map((plate, i) => {
                const built = allBuilt || i <= active;
                const isActive = i === active;
                return (
                  <motion.g
                    key={`label-${i}`}
                    initial={false}
                    animate={{ y: isActive ? -LIFT : 0 }}
                    transition={transition}
                  >
                    <text
                      x={plate.label[0] - 16}
                      y={plate.label[1] + 4}
                      textAnchor="end"
                      fontSize="10"
                      letterSpacing="1.2"
                      fill={
                        built
                          ? isActive
                            ? "var(--halyard-accent)"
                            : "var(--foreground)"
                          : "var(--muted-foreground)"
                      }
                      className="font-mono uppercase"
                    >
                      {layers[i].index} {layers[i].title}
                    </text>
                  </motion.g>
                );
              })}
            </svg>
          </div>
        </div>
      </div>
    </Section>
  );
}

/**
 * One layer row. The description opens inline under the title, the way the
 * Scroll Card component reveals its copy: in scroll mode its height follows
 * the scroll position continuously, so one row closes as the next opens.
 */
function LayerRow({
  index,
  active,
  past,
  scrollDriven,
  progress,
  reduce,
  onSelect,
}: {
  index: number;
  active: boolean;
  past: boolean;
  scrollDriven: boolean;
  progress: MotionValue<number>;
  reduce: boolean;
  onSelect: () => void;
}) {
  const item = layers[index];
  const last = Math.max(1, layers.length - 1);
  const peak = index / last;
  const step = 1 / last;
  // One row has no next row to hand off to, so it stays open throughout.
  const open = useTransform(
    progress,
    index === 0
      ? [0, step]
      : index === last
        ? [peak - step, 1]
        : [peak - step, peak, peak + step],
    index === 0 && layers.length === 1
      ? [1, 1]
      : index === 0
        ? [1, 0]
        : index === last
          ? [0, 1]
          : [0, 1, 0],
  );

  const contentRef = useRef<HTMLDivElement>(null);
  const contentHeight = useMotionValue(0);
  useEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    const measure = () => contentHeight.set(el.offsetHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [contentHeight]);

  const height = useTransform(() => open.get() * contentHeight.get());
  const opacity = useTransform(open, [0, 0.5, 1], [0, 0, 1]);
  const y = useTransform(open, [0, 1], [-6, 0]);
  const fill = useTransform(open, [0, 1], ["0%", "100%"]);
  const panelId = `layer-panel-${index}`;

  return (
    <li className="border-border relative border-b">
      <button
        type="button"
        aria-expanded={active}
        aria-controls={panelId}
        onClick={onSelect}
        onFocus={scrollDriven ? undefined : onSelect}
        onPointerEnter={scrollDriven ? undefined : onSelect}
        className={cn(
          "flex w-full items-center gap-4 py-4 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[var(--halyard-accent)]",
          active
            ? "text-foreground"
            : "text-muted-foreground hover:text-foreground",
        )}
      >
        <span
          className={cn(
            "font-mono text-[11px] tracking-[0.14em] transition-colors",
            active && "text-[var(--halyard-accent)]",
          )}
        >
          {item.index}
        </span>
        <span
          style={{ fontFamily: "var(--font-display, inherit)" }}
          className="text-2xl font-light tracking-[-0.02em]"
        >
          {item.title}
        </span>
      </button>

      <motion.div
        id={panelId}
        role="region"
        aria-label={`Layer ${item.index}, ${item.title}`}
        // Collapsed panels stay mounted for measuring but leave the a11y tree.
        aria-hidden={!active}
        className="overflow-hidden"
        style={scrollDriven ? { height } : undefined}
        initial={false}
        animate={
          // Scroll mode drives height from the style below; reset opacity
          // in case the first (pre-media-query) render animated it to 0.
          scrollDriven
            ? { opacity: 1 }
            : { height: active ? "auto" : 0, opacity: active ? 1 : 0 }
        }
        transition={reduce ? { duration: 0 } : SPRING}
      >
        <motion.div
          ref={contentRef}
          style={scrollDriven ? { opacity, y } : undefined}
          className="pb-5 pl-[calc(1rem+2ch)]"
        >
          <p className="text-muted-foreground max-w-md leading-relaxed">
            {item.body}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {item.chips.map((chip) => (
              <Chip key={chip}>{chip}</Chip>
            ))}
          </div>
        </motion.div>
      </motion.div>

      {past ? (
        <span className="bg-foreground absolute bottom-[-1px] left-0 h-[2px] w-full" />
      ) : null}
      {scrollDriven ? (
        <motion.span
          aria-hidden="true"
          style={{ width: fill }}
          className="absolute bottom-[-1px] left-0 h-[2px] bg-[var(--halyard-accent)]"
        />
      ) : active ? (
        <span className="absolute bottom-[-1px] left-0 h-[2px] w-full bg-[var(--halyard-accent)]" />
      ) : null}
    </li>
  );
}
