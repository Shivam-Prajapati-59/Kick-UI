"use client";

import type { CSSProperties } from "react";
import { useEffect, useRef, useState } from "react";
import {
  animate,
  motion,
  useInView,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
} from "motion/react";
import { metrics, monthlyVolume } from "../data";
import { IsoBox, iso, type IsoBoxSpec } from "../iso";
import { Reveal, Section, SectionTab } from "../primitives";

const SCALE = 26;
const MAX_H = 6;
const STEP = 1.3;
const SPRING = { type: "spring" as const, bounce: 0, duration: 0.4 };

// The "night" section inverts the page tokens for its own drawing tones.
const night = {
  "--night-bg": "var(--foreground)",
  "--night-fg": "var(--background)",
  background: "var(--night-bg)",
  color: "var(--night-fg)",
} as CSSProperties;

const count = monthlyVolume.length;
const max = Math.max(...monthlyVolume.map((p) => p.volume));
const labelled = new Set([0, Math.floor(count / 2), count - 1]);

export function Metrics() {
  const reduce = !!useReducedMotion();
  const chartRef = useRef<SVGSVGElement>(null);
  const inView = useInView(chartRef, { once: true, amount: 0.4 });
  const [hovered, setHovered] = useState<number | null>(null);

  // 0 -> 1 as the chart scrolls in; each bar starts a little after the last.
  const grow = useMotionValue(reduce ? 1 : 0);
  const [progress, setProgress] = useState(reduce ? 1 : 0);
  useMotionValueEvent(grow, "change", setProgress);
  useEffect(() => {
    if (reduce) {
      grow.set(1);
      return;
    }
    if (!inView) return;
    const controls = animate(grow, 1, {
      duration: 1.1,
      ease: [0.22, 1, 0.36, 1],
    });
    return () => controls.stop();
  }, [inView, reduce, grow]);

  const barGrowth = (i: number) => {
    const start = (i / count) * 0.45;
    return Math.max(0, Math.min(1, (progress - start) / 0.55));
  };

  const bars: IsoBoxSpec[] = monthlyVolume.map((p, i) => ({
    x: i * STEP,
    y: 0,
    z: 0.3,
    w: 0.9,
    d: 0.9,
    h: Math.max(0.01, (p.volume / max) * MAX_H * barGrowth(i)),
    tone: i === count - 1 ? "nightAccent" : "night",
  }));
  const base: IsoBoxSpec = {
    x: -0.6,
    y: -0.6,
    z: 0,
    w: count * STEP + 0.5,
    d: 2.1,
    h: 0.3,
    tone: "night",
  };
  const [x0] = iso(-0.6, 1.5, 0, SCALE);
  const [x1] = iso(count * STEP, -0.6, 0, SCALE);
  // The first bar sits highest on screen, so frame the top from it.
  const [, yTop] = iso(0, 0, MAX_H + 1.6, SCALE);
  const [, yBottom] = iso(count * STEP, 1.5, 0, SCALE);
  const first = monthlyVolume[0];
  const latest = monthlyVolume[count - 1];

  return (
    <Section
      id="metrics"
      tag="05 Metrics"
      style={night}
      className="[&_.text-muted-foreground]:text-[color-mix(in_oklch,var(--night-fg)_60%,transparent)]"
    >
      <div className="grid items-start gap-14 lg:grid-cols-[0.9fr_1.1fr]">
        <div>
          <SectionTab index="05" label="Metrics" />
          <Reveal>
            <h2
              style={{ fontFamily: "var(--font-display, inherit)" }}
              className="mt-8 text-5xl leading-[1.02] font-light tracking-[-0.035em] sm:text-6xl"
            >
              Two billion a month.{" "}
              <span className="text-muted-foreground">
                Still boring, on purpose.
              </span>
            </h2>
          </Reveal>
          <dl className="mt-10 border-t border-[color-mix(in_oklch,var(--night-fg)_14%,transparent)]">
            {metrics.map((metric) => (
              <div
                key={metric.label}
                className="flex flex-row-reverse items-baseline justify-between gap-6 border-b border-[color-mix(in_oklch,var(--night-fg)_14%,transparent)] py-5"
              >
                <dt className="text-muted-foreground text-right font-mono text-[10px] tracking-[0.14em] uppercase">
                  {metric.label}
                </dt>
                <dd
                  style={{ fontFamily: "var(--font-display, inherit)" }}
                  className="text-5xl font-light tracking-[-0.03em] tabular-nums"
                >
                  {metric.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <div>
          <ul className="sr-only">
            {monthlyVolume.map((point) => (
              <li key={point.month}>
                {point.month}: ${point.volume.toFixed(2)} billion
              </li>
            ))}
          </ul>
          <svg
            ref={chartRef}
            viewBox={`${x0 - 20} ${yTop - 10} ${x1 - x0 + 40} ${yBottom - yTop + 40}`}
            className="h-auto w-full"
            role="img"
            aria-label={`Isometric bar chart of monthly volume, growing from ${first.volume} billion dollars in ${first.month} to ${latest.volume} billion dollars in ${latest.month}`}
            style={{ overflow: "visible" }}
            onPointerLeave={() => setHovered(null)}
          >
            <IsoBox box={base} scale={SCALE} />
            {bars.map((bar, i) => (
              <motion.g
                key={monthlyVolume[i].month}
                onPointerEnter={() => setHovered(i)}
                initial={false}
                animate={{ y: hovered === i && !reduce ? -8 : 0 }}
                transition={SPRING}
              >
                <IsoBox box={bar} scale={SCALE} />
              </motion.g>
            ))}
            {/* All text after all bars, so no label is ever hidden. */}
            {bars.map((bar, i) => {
              const point = monthlyVolume[i];
              const [lx, ly] = iso(bar.x + 0.45, 1.5, 0, SCALE);
              const [vx, vy] = iso(bar.x + 0.45, 0.45, 0.3 + bar.h, SCALE);
              const isHovered = hovered === i;
              const show = hovered === null ? labelled.has(i) : isHovered;
              return (
                <g key={point.month} pointerEvents="none">
                  <text
                    x={lx}
                    y={ly + 14}
                    textAnchor="middle"
                    fontSize="10"
                    fill={
                      isHovered
                        ? "var(--night-fg)"
                        : "color-mix(in oklch, var(--night-fg) 55%, var(--night-bg))"
                    }
                    className="font-mono uppercase"
                  >
                    {point.month.slice(0, 1)}
                  </text>
                  <motion.g
                    initial={false}
                    animate={{
                      opacity: show && progress > 0.6 ? 1 : 0,
                      y: isHovered && !reduce ? -8 : 0,
                    }}
                    transition={SPRING}
                  >
                    <text
                      x={vx}
                      y={vy - 14}
                      textAnchor="middle"
                      fontSize="12"
                      fill={
                        i === count - 1
                          ? "color-mix(in oklch, var(--halyard-accent) 60%, var(--night-fg))"
                          : "var(--night-fg)"
                      }
                      className="font-mono"
                    >
                      {isHovered
                        ? `${point.month} $${point.volume.toFixed(2)}B`
                        : point.volume.toFixed(2)}
                    </text>
                  </motion.g>
                </g>
              );
            })}
          </svg>
          <div className="text-muted-foreground mt-6 flex justify-between gap-4 font-mono text-[10px] tracking-[0.14em] uppercase">
            <span>Monthly volume, $B</span>
            <span>
              {first.month} {"–"} {latest.month}
            </span>
          </div>
        </div>
      </div>
    </Section>
  );
}
