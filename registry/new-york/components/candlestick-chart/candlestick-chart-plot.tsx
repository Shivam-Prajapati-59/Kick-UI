"use client";
import {
  createContext,
  memo,
  useContext,
  useLayoutEffect,
  useMemo,
  type ReactNode,
} from "react";
import {
  animate,
  AnimatePresence,
  motion,
  useMotionValue,
  useTransform,
} from "motion/react";
import { ComposedChart, XAxis, YAxis } from "recharts";
import {
  formatAxisPrice,
  priceTicks,
  springTo,
  TIME_AXIS_H,
  timeAxisLabels,
  VOLUME_AREA,
  type Candle,
  type PriceScale,
} from "./candlestick-chart-utils";

const AXIS_TEXT = {
  fill: "var(--color-muted-foreground)",
  fontSize: 11,
  fontVariantNumeric: "tabular-nums",
} as const;

export interface PlotState {
  activeIndex: number;
  /** Height of the price tag on the axis, or null without one. */
  markerY: number | null;
  /** How shapes move to new data: 0 snaps into place. */
  duration: number;
  hollow: boolean;
  muted: boolean;
}

/** Lets a hover repaint only the shapes, not the whole Recharts tree. */
export const PlotContext = createContext<PlotState | null>(null);

function usePlotState() {
  const state = useContext(PlotContext);
  if (!state) throw new Error("PlotContext is missing");
  return state;
}

const toneOf = (candle: Candle, muted: boolean) =>
  muted
    ? "var(--color-muted-foreground)"
    : candle.close >= candle.open
      ? "var(--cc-up)"
      : "var(--cc-down)";

const FADE =
  "transition-opacity duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]";
const dimmed = (index: number, activeIndex: number) =>
  activeIndex >= 0 && index > activeIndex;

interface ShapeProps {
  index: number;
  x: number;
  y: number;
  width: number;
  height: number;
  candle: Candle;
}

/** Wicks plus a body with fully rounded ends, always with the same commands. */
function candlePath({
  x,
  width,
  middle,
  top,
  bottom,
  wickTop,
  wickBottom,
}: {
  x: number;
  width: number;
  middle: number;
  top: number;
  bottom: number;
  wickTop: number;
  wickBottom: number;
}) {
  // The 1px stroke is part of the body, so the outline stays inside its width.
  const left = x + 0.5;
  const right = Math.max(left + 0.5, x + width - 0.5);
  const r = Math.min((right - left) / 2, (bottom - top) / 2);
  const arc = `A${r} ${r} 0 0 1`;
  return `M${middle} ${wickTop}L${middle} ${top}M${middle} ${bottom}L${middle} ${Math.max(bottom, wickBottom)}M${left} ${top + r}${arc} ${left + r} ${top}L${right - r} ${top}${arc} ${right} ${top + r}L${right} ${bottom - r}${arc} ${right - r} ${bottom}L${left + r} ${bottom}${arc} ${left} ${bottom - r}Z`;
}

const CandleShape = memo(function CandleShape({
  index,
  x,
  y,
  width,
  height,
  candle,
}: ShapeProps) {
  const { activeIndex, duration, hollow, muted } = usePlotState();
  const { open, high, low, close } = candle;
  const at = (price: number) =>
    high > low ? y + ((high - price) / (high - low)) * height : y;
  const top = at(Math.max(open, close));
  const bottom = Math.max(top + 2, at(Math.min(open, close)));
  const middle = x + width / 2;
  const mid = (top + bottom) / 2;
  const shape = { x, width, middle, wickTop: y, wickBottom: y + height };
  const d = candlePath({ ...shape, top, bottom });
  const flat = candlePath({
    ...shape,
    top: mid,
    bottom: mid,
    wickTop: mid,
    wickBottom: mid,
  });
  const tone = toneOf(candle, muted);
  return (
    <g className={FADE} opacity={dimmed(index, activeIndex) ? 0.25 : 1}>
      <motion.path
        className="transition-[stroke,fill] duration-150 ease-[ease]"
        initial={duration === 0 ? false : { d: flat }}
        animate={{ d }}
        transition={springTo(duration)}
        stroke={tone}
        fill={hollow && close >= open ? "none" : tone}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </g>
  );
});

const VolumeShape = memo(function VolumeShape({
  index,
  x,
  y,
  width,
  height,
  candle,
}: ShapeProps) {
  const { activeIndex, duration, muted } = usePlotState();
  return (
    <g className={FADE} opacity={dimmed(index, activeIndex) ? 0.06 : 0.22}>
      <motion.rect
        initial={false}
        animate={{ attrX: x, attrY: y, width, height }}
        transition={springTo(duration)}
        rx={1}
        fill={toneOf(candle, muted)}
      />
    </g>
  );
});

/**
 * Drawn as one series instead of Recharts Bars: a Bar recreates every shape
 * when its data changes, which would flicker on each live price.
 */
function CandleSeries({
  candles,
  left,
  plotWidth,
  height,
  scale,
  showVolume,
  slide,
}: {
  candles: Candle[];
  left: number;
  plotWidth: number;
  height: number;
  scale: PriceScale;
  showVolume: boolean;
  slide: number;
}) {
  // A new candle slides the whole row left by one place.
  const offset = useMotionValue(0);
  useLayoutEffect(() => {
    if (slide === 0) return;
    const controls = animate(offset, [1, 0], {
      duration: 0.3,
      ease: [0.77, 0, 0.175, 1],
    });
    return () => controls.stop();
  }, [slide, offset]);
  const band = plotWidth / Math.max(1, candles.length);
  const slideX = useTransform(offset, (value) => value * band);
  // Capped, so one or two candles don't turn into blobs.
  const width = Math.min(band * 0.74, 24);
  const maxVolume = Math.max(1e-9, ...candles.map((c) => c.volume ?? 0));
  const volumeArea = height * (VOLUME_AREA - 0.01);
  const xOf = (index: number) => left + (index + 0.5) * band - width / 2;
  return (
    <motion.g data-slot="candles" style={{ x: slideX }}>
      <AnimatePresence initial={false}>
        {showVolume ? (
          <motion.g
            key="volume"
            data-slot="volume"
            style={{ originY: 1 }}
            initial={{ opacity: 0, scaleY: 0 }}
            animate={{ opacity: 1, scaleY: 1 }}
            exit={{ opacity: 0, scaleY: 0 }}
            transition={springTo(0.25)}
          >
            {candles.map((candle, index) => {
              const bar = ((candle.volume ?? 0) / maxVolume) * volumeArea;
              return (
                <VolumeShape
                  key={index}
                  index={index}
                  x={xOf(index)}
                  y={height - bar}
                  width={width}
                  height={bar}
                  candle={candle}
                />
              );
            })}
          </motion.g>
        ) : null}
      </AnimatePresence>
      {candles.map((candle, index) => {
        const y = scale.y(candle.high);
        return (
          <CandleShape
            key={index}
            index={index}
            x={xOf(index)}
            y={y}
            width={width}
            height={scale.y(candle.low) - y}
            candle={candle}
          />
        );
      })}
    </motion.g>
  );
}

function PriceTick({ y, text }: { y: number; text: string }) {
  const { markerY, muted } = usePlotState();
  const center = Math.max(7, y);
  const covered = markerY !== null && Math.abs(markerY - center) < 18;
  return (
    <g className={FADE} opacity={muted || covered ? 0 : 1}>
      <text x={0} y={center + 4} style={AXIS_TEXT}>
        {text}
        <tspan dx={5} fontWeight={700}>
          ·
        </tspan>
      </text>
    </g>
  );
}

function TimeTick({ x, y, text }: { x: number; y: number; text: string }) {
  const { muted } = usePlotState();
  return (
    <g className={FADE} opacity={muted ? 0 : 1}>
      <circle cx={x} cy={y + 6} r={1.25} fill={AXIS_TEXT.fill} />
      <text x={x} y={y + 24} textAnchor="middle" style={AXIS_TEXT}>
        {text}
      </text>
    </g>
  );
}

const NO_MARGIN = { top: 0, right: 0, bottom: 0, left: 0 };

/** The Recharts part: axes, candles, volume and any extra children. */
export const CandlePlot = memo(function CandlePlot({
  candles,
  width,
  height,
  gutter,
  step,
  scale,
  showVolume,
  slide,
  priceFormatter,
  children,
}: {
  candles: Candle[];
  width: number;
  height: number;
  gutter: number;
  step: number;
  scale: PriceScale;
  showVolume: boolean;
  /** Changes when a new candle pushes the row along. */
  slide: number;
  priceFormatter?: (value: number) => string;
  children?: ReactNode;
}) {
  const prices = priceTicks(scale.low, scale.high);
  const priceStep = prices.length > 1 ? prices[1] - prices[0] : 1;
  // Large prices shorten to "97.5k" or "122M" while the steps still read exactly.
  const top = Math.abs(prices[prices.length - 1] ?? 0);
  const [unit, suffix] =
    top >= 10_000_000 && priceStep >= 10_000
      ? [1_000_000, "M"]
      : top >= 10_000 && priceStep >= 10
        ? [1000, "k"]
        : [1, ""];
  const axisLabel = (value: number) =>
    priceFormatter
      ? priceFormatter(value)
      : `${formatAxisPrice(value / unit, priceStep / unit)}${suffix}`;
  const times = useMemo(
    () =>
      new Map(
        timeAxisLabels(candles, step, width - gutter).map((label) => [
          label.key,
          label,
        ]),
      ),
    [candles, step, width, gutter],
  );
  return (
    <ComposedChart
      data={candles}
      width={width}
      height={height + TIME_AXIS_H}
      margin={NO_MARGIN}
      accessibilityLayer={false}
    >
      <XAxis
        dataKey="time"
        scale="band"
        height={TIME_AXIS_H}
        axisLine={false}
        tickLine={false}
        interval={0}
        ticks={[...times.keys()]}
        tick={({ payload }) => {
          const label = times.get(Number(payload.value));
          return label ? (
            <TimeTick x={gutter + label.x} y={height} text={label.text} />
          ) : (
            <g />
          );
        }}
      />
      <YAxis
        width={gutter}
        domain={[scale.axisLow, scale.high]}
        allowDataOverflow
        axisLine={false}
        tickLine={false}
        interval={0}
        ticks={prices}
        tick={({ y, payload }) => (
          <PriceTick y={Number(y)} text={axisLabel(Number(payload.value))} />
        )}
      />
      <CandleSeries
        candles={candles}
        slide={slide}
        left={gutter}
        plotWidth={width - gutter}
        height={height}
        scale={scale}
        showVolume={showVolume}
      />
      {children}
    </ComposedChart>
  );
});
