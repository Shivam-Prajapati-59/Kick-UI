"use client";

import { memo, useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import {
  motion,
  useInView,
  useMotionValueEvent,
  useSpring,
} from "motion/react";
import { hero, heroStats } from "../data";
import { IsoBox, iso, type IsoBoxSpec } from "../iso";
import { Button, Display, Eyebrow, useReducedMotion } from "../primitives";

// `hero.title` is two lines: the ink lead, then the muted rest.
const [heroLead, heroRest] = hero.title.split("\n");

// A BTC-PERP candle chart drawn in blocks. Price units are abstract and map
// to dollars through `usd`. Open, high, low, close per candle; the market
// chops, sells off, rallies, gets rejected near the top and pulls back.
const CANDLES: [number, number, number, number][] = [
  [3.2, 3.7, 3.0, 3.6],
  [3.6, 3.9, 3.4, 3.5],
  [3.6, 4.0, 3.3, 3.5],
  [3.5, 3.8, 2.9, 3.0],
  [3.0, 3.7, 2.8, 3.5],
  [3.5, 4.1, 3.4, 3.9],
  [3.9, 4.0, 3.2, 3.3],
  [3.3, 3.5, 2.8, 3.0],
  [3.0, 3.6, 2.7, 3.4],
  [3.4, 4.3, 3.3, 4.1],
  [4.1, 4.4, 3.0, 3.2],
  [3.2, 3.4, 2.2, 2.5],
  [2.5, 3.6, 2.4, 3.4],
  [3.4, 5.0, 3.3, 4.8],
  [4.8, 6.0, 4.6, 5.8],
  [5.8, 6.1, 4.7, 5.0],
  [5.0, 6.4, 4.9, 6.2],
  [6.2, 7.6, 6.1, 7.4],
  [7.4, 7.8, 6.4, 6.7],
];
// The live candle opens here; its close ticks around LIVE_START.
const LIVE_OPEN = 6.7;
const LIVE_START = 7.2;
const ENTRY = 11; // the long was opened at this candle's close
const SIZE_BTC = 0.5;

const SCALE = 26;
const K = 1.9; // world units per price unit
const STEP = 1.12;
const W = 0.92;
const WICK = 0.16;
const COUNT = CANDLES.length + 1;
const END = COUNT * STEP + 0.2;
const FRONT = W + 0.5; // y of the guide lines, just in front of the candles

const z = (price: number) => (price - 2) * K;
const usd = (price: number) => 95240 + price * 300;
const fmt = (n: number) =>
  n.toLocaleString("en-US", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });

function candleBoxes(
  index: number,
  [open, high, low, close]: [number, number, number, number],
): IsoBoxSpec[] {
  const x = index * STEP;
  const tone = close >= open ? "long" : "short";
  const bottom = z(Math.min(open, close));
  const top = z(Math.max(open, close));
  const inset = (W - WICK) / 2;
  return [
    {
      x: x + inset,
      y: inset,
      z: z(low),
      w: WICK,
      d: WICK,
      h: bottom - z(low),
      tone,
    },
    { x, y: 0, z: bottom, w: W, d: W, h: Math.max(0.12, top - bottom), tone },
    {
      x: x + inset,
      y: inset,
      z: top,
      w: WICK,
      d: WICK,
      h: z(high) - top,
      tone,
    },
  ];
}

const pt = (x: number, y: number, zz: number) => iso(x, y, zz, SCALE);

// Static geometry, computed once.
const staticBoxes = CANDLES.map((c, i) => candleBoxes(i, c));
const gridLines = [3, 5, 7].map((p) => [
  pt(-0.4, FRONT, z(p)),
  pt(END, FRONT, z(p)),
]);
const entryZ = z(CANDLES[ENTRY][3]);
const entryUsd = usd(CANDLES[ENTRY][3]);
const entryPoint = pt(ENTRY * STEP + W / 2, FRONT, entryZ);
const entryEnd = pt((COUNT - 1) * STEP + W, FRONT, entryZ);
const arcFrom = pt(STEP * 6, 0.4, z(8.1));
const arcTo = pt(STEP * (COUNT - 3), 0.4, z(8.1));
const arcPeak = pt(STEP * (COUNT / 2), 0.4, z(9.1));
const arcPath = `M ${arcFrom[0]} ${arcFrom[1]} Q ${arcPeak[0]} ${arcPeak[1]} ${arcTo[0]} ${arcTo[1]}`;

// viewBox: hug the candles and the overlays, plus room for the labels.
const extents = [
  ...CANDLES.flatMap(([, high, low], i) => [
    pt(i * STEP, 0, z(high)),
    pt(i * STEP + W, W, z(low)),
  ]),
  pt(END, FRONT, z(7.8)),
  arcFrom,
  arcPeak,
  entryPoint,
  entryEnd,
];
const minX = Math.min(...extents.map((c) => c[0])) - 30;
const maxX = Math.max(...extents.map((c) => c[0])) + 132;
const minY = Math.min(...extents.map((c) => c[1])) - 16;
const maxY = Math.max(...extents.map((c) => c[1])) + 16;
const viewBox = `${minX} ${minY} ${maxX - minX} ${maxY - minY}`;

// The finished candles never change, so they skip the re-renders the live
// candle triggers on every spring frame.
const StaticCandles = memo(function StaticCandles({
  reduce,
}: {
  reduce: boolean;
}) {
  return (
    <>
      {staticBoxes.map((boxes, i) => (
        <motion.g
          key={i}
          initial={reduce ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: 0.5,
            delay: 0.15 + i * 0.035,
            ease: [0.22, 1, 0.36, 1],
          }}
        >
          {boxes.map((box, j) => (
            <IsoBox key={j} box={box} scale={SCALE} />
          ))}
        </motion.g>
      ))}
    </>
  );
});

function HeroChart() {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.3 });
  // Moving content must be stoppable: this holds the price feed and the
  // funding dot; the chart itself stays on screen.
  const [paused, setPaused] = useState(false);
  const still = reduce || paused;

  // The last candle is live: its close drifts on a spring, and the mark
  // line and the position's PnL follow it.
  const target = useSpring(LIVE_START, { stiffness: 90, damping: 18 });
  const [live, setLive] = useState(LIVE_START);
  useMotionValueEvent(target, "change", setLive);
  useEffect(() => {
    if (still || !inView) return;
    const id = window.setInterval(() => {
      const next = target.get() + (Math.random() - 0.48) * 0.5;
      target.set(Math.min(7.7, Math.max(6.6, next)));
    }, 1400);
    return () => window.clearInterval(id);
  }, [still, inView, target]);

  const liveCandle: [number, number, number, number] = [
    LIVE_OPEN,
    Math.max(7.5, live + 0.1),
    Math.min(6.5, live - 0.1),
    live,
  ];
  const liveBoxes = candleBoxes(CANDLES.length, liveCandle);
  const markZ = z(live);
  const markFrom = pt(-0.4, FRONT, markZ);
  const markTo = pt(END, FRONT, markZ);
  const mark = usd(live);
  const pnl = (mark - entryUsd) * SIZE_BTC;
  const pnlText = `${pnl >= 0 ? "+" : "-"}$${Math.abs(Math.round(pnl)).toLocaleString("en-US")}`;

  return (
    <div ref={ref} className="relative">
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <p className="font-mono text-xs tracking-[0.14em] uppercase">
            BTC-PERP · 1H
          </p>
          <p className="text-muted-foreground mt-0.5 font-mono text-[10px] tracking-[0.08em] uppercase">
            Index 97,436.0 · 50× max
          </p>
        </div>
        {reduce ? null : (
          <button
            type="button"
            onClick={() => setPaused((value) => !value)}
            aria-label={paused ? "Resume live chart" : "Pause live chart"}
            className="border-border text-muted-foreground hover:text-foreground grid size-7 place-items-center border transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[var(--halyard-accent)]"
          >
            {paused ? (
              <Play aria-hidden="true" className="size-3" />
            ) : (
              <Pause aria-hidden="true" className="size-3" />
            )}
          </button>
        )}
      </div>

      <svg
        viewBox={viewBox}
        role="img"
        aria-label={`BTC-PERP hourly candles drawn as blocks, green up and red down. Mark price ${fmt(mark)}. A 10x long opened at ${fmt(entryUsd)} shows ${pnlText}. Funding is 0.0013% per hour, longs pay shorts.`}
        className="h-auto w-full"
        style={{ overflow: "visible" }}
      >
        {gridLines.map(([a, b], i) => (
          <line
            key={i}
            x1={a[0]}
            y1={a[1]}
            x2={b[0]}
            y2={b[1]}
            stroke="color-mix(in oklch, var(--foreground) 9%, transparent)"
            vectorEffect="non-scaling-stroke"
          />
        ))}

        <StaticCandles reduce={reduce} />
        <motion.g
          initial={reduce ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: 0.5,
            delay: 0.15 + CANDLES.length * 0.035,
            ease: [0.22, 1, 0.36, 1],
          }}
        >
          {liveBoxes.map((box, j) => (
            <IsoBox key={j} box={box} scale={SCALE} />
          ))}
        </motion.g>

        {/* Funding: longs pay shorts, a dot travels the arc. */}
        <path
          d={arcPath}
          fill="none"
          stroke="var(--halyard-accent)"
          strokeWidth={1.5}
          strokeDasharray="2 5"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d={`M ${arcTo[0] - 10} ${arcTo[1] - 6} L ${arcTo[0]} ${arcTo[1]} L ${arcTo[0] - 5} ${arcTo[1] - 11}`}
          fill="none"
          stroke="var(--halyard-accent)"
          strokeWidth={1.5}
        />
        {still || !inView ? (
          <circle
            cx={arcPeak[0]}
            cy={arcPeak[1] + 20}
            r={4}
            fill="var(--halyard-accent)"
          />
        ) : (
          <circle r={4} fill="var(--halyard-accent)">
            <animateMotion dur="3.2s" repeatCount="indefinite" path={arcPath} />
          </circle>
        )}
        <g className="hidden sm:inline">
          <text
            x={arcPeak[0] + 24}
            y={arcPeak[1] + 6}
            fontSize="10"
            letterSpacing="1.2"
            fill="var(--foreground)"
            className="font-mono uppercase"
          >
            Funding +0.0013% / 1h
          </text>
          <text
            x={arcPeak[0] + 24}
            y={arcPeak[1] + 20}
            fontSize="9"
            letterSpacing="1"
            fill="var(--muted-foreground)"
            className="font-mono uppercase"
          >
            Longs pay shorts
          </text>
        </g>

        {/* The long: entry level, marker and live PnL. */}
        <line
          x1={entryPoint[0]}
          y1={entryPoint[1]}
          x2={entryEnd[0]}
          y2={entryEnd[1]}
          stroke="var(--halyard-long)"
          strokeOpacity={0.7}
          strokeDasharray="2 3"
          vectorEffect="non-scaling-stroke"
        />
        <circle
          cx={entryPoint[0] - 12}
          cy={entryPoint[1]}
          r={10}
          fill="var(--background)"
          stroke="var(--halyard-long)"
        />
        <path
          d={`M ${entryPoint[0] - 12} ${entryPoint[1] + 5} V ${entryPoint[1] - 5} M ${entryPoint[0] - 16} ${entryPoint[1] - 1} L ${entryPoint[0] - 12} ${entryPoint[1] - 5} L ${entryPoint[0] - 8} ${entryPoint[1] - 1}`}
          stroke="var(--halyard-long)"
          strokeWidth={1.5}
          fill="none"
        />
        <g className="hidden sm:inline">
          <rect
            x={entryPoint[0] - 178}
            y={entryPoint[1] - 11}
            width={150}
            height={22}
            fill="var(--background)"
            stroke="var(--halyard-long)"
          />
          <text
            x={entryPoint[0] - 103}
            y={entryPoint[1] + 4}
            textAnchor="middle"
            fontSize="10"
            letterSpacing="0.8"
            fill={pnl >= 0 ? "var(--halyard-long)" : "var(--halyard-short)"}
            className="font-mono uppercase tabular-nums"
          >
            Long 10× · {pnlText}
          </text>
        </g>

        {/* Mark price follows the live candle. */}
        <line
          x1={markFrom[0]}
          y1={markFrom[1]}
          x2={markTo[0]}
          y2={markTo[1]}
          stroke="var(--foreground)"
          strokeOpacity={0.55}
          strokeDasharray="3 4"
          vectorEffect="non-scaling-stroke"
        />
        <g className="hidden sm:inline">
          <rect
            x={markTo[0] + 6}
            y={markTo[1] - 11}
            width={118}
            height={22}
            fill="var(--foreground)"
          />
          <text
            x={markTo[0] + 65}
            y={markTo[1] + 4}
            textAnchor="middle"
            fontSize="10"
            letterSpacing="0.8"
            fill="var(--background)"
            className="font-mono uppercase tabular-nums"
          >
            Mark {fmt(mark)}
          </text>
        </g>
      </svg>

      <p className="mt-2 flex items-center justify-end gap-2 font-mono text-[10px] tracking-[0.14em] text-[var(--halyard-accent)] uppercase">
        <span
          aria-hidden="true"
          className="size-1.5 bg-[var(--halyard-accent)]"
        />
        Vault · the other side of every fill
      </p>
    </div>
  );
}

export function Hero() {
  return (
    <section id="hero" className="relative">
      <div className="grid items-center gap-12 px-6 pt-16 pb-14 sm:px-10 sm:pt-20 lg:grid-cols-[1.05fr_1fr] lg:px-14">
        <div>
          <Eyebrow>{hero.eyebrow}</Eyebrow>
          <Display
            as="h1"
            lead={heroLead}
            rest={heroRest}
            stacked
            className="mt-6 text-5xl sm:text-6xl md:text-[3.6rem] lg:text-[5.2rem]"
          />
          <p className="text-muted-foreground mt-6 max-w-lg text-base leading-relaxed sm:text-lg">
            {hero.lead}
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-4">
            <Button href={hero.primary.href} arrow>
              {hero.primary.label}
            </Button>
            <Button href={hero.secondary.href} variant="secondary">
              {hero.secondary.label}
            </Button>
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="mx-auto w-full max-w-[600px]"
        >
          <HeroChart />
        </motion.div>
      </div>

      <div className="border-border mx-6 flex flex-col gap-3 border-t py-5 sm:mx-10 sm:flex-row sm:items-center sm:justify-between lg:mx-14">
        <ul className="flex flex-wrap gap-x-7 gap-y-2 font-mono text-[11px] tracking-[0.12em] uppercase">
          {heroStats.map((stat, index) => (
            <li key={stat.label} className="flex items-center gap-2">
              {index === 0 ? (
                <span
                  aria-hidden="true"
                  className="size-1.5 bg-[var(--halyard-accent)]"
                />
              ) : null}
              <span className="text-foreground tabular-nums">{stat.value}</span>
              <span className="text-muted-foreground">{stat.label}</span>
            </li>
          ))}
        </ul>
        <a
          href="#how-it-works"
          className="text-muted-foreground hover:text-foreground font-mono text-[11px] tracking-[0.12em] uppercase"
        >
          See how it works ↗
        </a>
      </div>
    </section>
  );
}
