"use client";
import { memo, useId, useLayoutEffect, useRef, type ReactNode } from "react";
import {
  animate,
  motion,
  useMotionValue,
  useTransform,
  type MotionValue,
} from "motion/react";
import { CartesianGrid, ComposedChart, XAxis, YAxis } from "recharts";
import { cn } from "@/lib/utils";
import {
  BOTTOM_SPACE,
  dotsPath,
  formatShort,
  linePath,
  resample,
  springTo,
  type PricePoint,
  type PriceScale,
} from "./price-chart-utils";

const TONE = "transition-[stroke,stop-color] duration-200 ease-[ease]";

/**
 * Drawn as its own series instead of a Recharts Area, so a new timeframe
 * reshapes the line from wherever it is, even halfway through the last change.
 */
function LineSeries({
  ys,
  left,
  plotWidth,
  height,
  duration,
  tone,
  cut,
}: {
  ys: number[];
  left: number;
  plotWidth: number;
  height: number;
  duration: number;
  tone: string;
  cut: MotionValue<number>;
}) {
  const id = useId();
  const shown = useRef(ys);
  const line = useMotionValue(linePath(ys, left, plotWidth));
  const dots = useMotionValue(dotsPath(ys, left, plotWidth));
  const bottom = height - BOTTOM_SPACE;
  const area = useTransform(
    line,
    (path) => `${path}L${left + plotWidth} ${bottom}L${left} ${bottom}Z`,
  );
  // Right of the pointer only the grey line is left.
  const restOpacity = useTransform(cut, (x) => (x >= left + plotWidth ? 0 : 1));

  useLayoutEffect(() => {
    const from = resample(shown.current, ys.length);
    const draw = (progress: number) => {
      shown.current = ys.map((y, i) => from[i] + (y - from[i]) * progress);
      line.set(linePath(shown.current, left, plotWidth));
      dots.set(dotsPath(shown.current, left, plotWidth));
    };
    if (duration === 0) {
      draw(1);
      return;
    }
    const controls = animate(0, 1, { ...springTo(duration), onUpdate: draw });
    return () => controls.stop();
  }, [ys, left, plotWidth, duration, line, dots]);

  return (
    <g data-slot="price-line" fill="none" strokeLinejoin="round">
      <defs>
        <linearGradient id={`${id}-fill`} x2="0" y2="1">
          <stop className={TONE} stopColor={tone} stopOpacity={0.22} />
          <stop className={TONE} offset="1" stopColor={tone} stopOpacity={0} />
        </linearGradient>
        <clipPath id={`${id}-cut`}>
          <motion.rect width={cut} height={height} />
        </clipPath>
      </defs>
      <motion.path
        d={line}
        className="stroke-muted-foreground/35"
        strokeWidth={2}
        style={{ opacity: restOpacity }}
      />
      <g clipPath={`url(#${id}-cut)`}>
        <motion.path d={area} fill={`url(#${id}-fill)`} />
        <motion.path
          d={line}
          className={TONE}
          stroke={tone}
          strokeWidth={2}
          strokeLinecap="round"
        />
        <motion.path
          d={dots}
          className={cn(TONE, "fill-card")}
          stroke={tone}
          strokeWidth={1.25}
        />
      </g>
    </g>
  );
}

const NO_MARGIN = { top: 0, right: 0, bottom: 0, left: 0 };

/** The Recharts part: axes, the line and any extra children. */
export const PricePlot = memo(function PricePlot({
  data,
  ys,
  width,
  height,
  left,
  right,
  scale,
  ticks,
  duration,
  tone,
  cut,
  priceFormatter,
  children,
}: {
  data: PricePoint[];
  /** The line in pixels, one height per point. */
  ys: number[];
  width: number;
  height: number;
  /** Width of the price axis. */
  left: number;
  /** Space kept free for the dot on the last point. */
  right: number;
  scale: PriceScale;
  ticks: number[];
  /** Seconds a new line takes to reshape; 0 snaps. */
  duration: number;
  tone: string;
  /** Where the coloured line ends, in px. */
  cut: MotionValue<number>;
  priceFormatter?: (value: number) => string;
  children?: ReactNode;
}) {
  const step = ticks.length > 1 ? ticks[1] - ticks[0] : 1;
  return (
    <ComposedChart
      data={data}
      width={width}
      height={height}
      margin={NO_MARGIN}
      accessibilityLayer={false}
    >
      <CartesianGrid
        stroke="var(--color-border)"
        strokeOpacity={0.16}
        verticalPoints={Array.from(
          { length: 7 },
          (_, index) => left + ((width - left - right) * index) / 6,
        )}
      />
      <XAxis
        dataKey="time"
        scale="point"
        height={0}
        padding={{ left: 0, right }}
        axisLine={false}
        tickLine={false}
        tick={false}
      />
      <YAxis
        width={left}
        domain={scale.domain}
        allowDataOverflow
        axisLine={false}
        tickLine={false}
        interval={0}
        ticks={ticks}
        tick={({ y, payload }) => (
          <text
            x={0}
            y={Number(y) + 4}
            className="fill-muted-foreground/70 text-[13px] tabular-nums"
          >
            {priceFormatter
              ? priceFormatter(Number(payload.value))
              : formatShort(Number(payload.value), step)}
          </text>
        )}
      />
      <LineSeries
        ys={ys}
        left={left}
        plotWidth={width - left - right}
        height={height}
        duration={duration}
        tone={tone}
        cut={cut}
      />
      {children}
    </ComposedChart>
  );
});
