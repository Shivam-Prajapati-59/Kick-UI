"use client";

import { useEffect, useState, type ReactNode } from "react";
import Image from "next/image";
import { ChartCandlestick, ChartNoAxesColumn } from "lucide-react";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { Popover } from "radix-ui";
import { ColorPicker } from "@/components/custom/ColorPicker";
import { CopyIcon } from "@/components/custom/CopyIcon";
import {
  CandlestickChart,
  type CandlePalette,
} from "@registry/new-york/components/candlestick-chart/candlestick-chart";
import { candlePalettes } from "@registry/new-york/components/candlestick-chart/candlestick-chart-palettes";
import { useLiveCandles } from "@registry/new-york/components/candlestick-chart/candlestick-chart-feed";

const PALETTE_NAMES: [CandlePalette, string][] = [
  ["neon", "Neon"],
  ["pastel", "Pastel"],
  ["cyber", "Cyber"],
  ["mono", "Mono"],
  ["ocean", "Ocean"],
  ["sunset", "Sunset"],
  ["gold", "Gold"],
];

const EASE_OUT = [0.23, 1, 0.32, 1] as const;
const PILL =
  "text-muted-foreground flex h-9 items-center gap-2 rounded-full px-3 text-[13px] font-medium transition-[color,background-color,scale] duration-150 motion-reduce:transition-none";

const ICONS = "https://assets.coingecko.com/coins/images";
const COINS = [
  { symbol: "BTC", image: `${ICONS}/1/large/bitcoin.png` },
  { symbol: "ETH", image: `${ICONS}/279/large/ethereum.png` },
  { symbol: "SOL", image: `${ICONS}/4128/large/solana.png` },
  { symbol: "BNB", image: `${ICONS}/825/large/bnb-icon2_2x.png` },
];

function CoinIcon({ image, size }: { image: string; size: number }) {
  return (
    <Image
      src={image}
      alt=""
      width={size}
      height={size}
      className="rounded-full"
    />
  );
}

/** Colour dot that opens our color picker. */
function ColorDot({
  label,
  value,
  onOpen,
  onChange,
}: {
  label: string;
  value: string;
  onOpen: () => void;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) onOpen();
      }}
    >
      <Popover.Trigger
        aria-label={label}
        title={label}
        className="focus-visible:outline-ring relative h-6 w-6 cursor-pointer rounded-full inset-ring inset-ring-black/15 transition-[scale] duration-150 outline-none before:absolute before:-inset-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid active:scale-[0.97] motion-reduce:transition-none"
        style={{ backgroundColor: value }}
      />
      <AnimatePresence>
        {open ? (
          <Popover.Portal forceMount>
            <Popover.Content
              asChild
              forceMount
              side="bottom"
              align="end"
              sideOffset={10}
              collisionPadding={8}
              aria-label={label}
              className="z-50 origin-(--radix-popover-content-transform-origin) outline-none"
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{
                  opacity: 0,
                  scale: 0.97,
                  transition: { duration: 0.15, ease: EASE_OUT },
                }}
                transition={{ duration: 0.2, ease: EASE_OUT }}
              >
                <ColorPicker value={value} onValueChange={onChange} />
              </motion.div>
            </Popover.Content>
          </Popover.Portal>
        ) : null}
      </AnimatePresence>
    </Popover.Root>
  );
}

const SLOT =
  "focus-visible:outline-ring flex h-7 w-14 sm:w-[72px] cursor-pointer items-center justify-center gap-1.5 rounded-full outline-none transition-[color,background-color,scale] duration-150 focus-visible:outline-2 focus-visible:outline-solid active:scale-[0.97] motion-reduce:transition-none";

/** Copies the custom colours as props, ready to paste on the chart. */
function CopyColors({ up, down }: { up: string; down: string }) {
  const code = `upColor="${up}" downColor="${down}"`;
  const [copiedCode, setCopiedCode] = useState("");
  // A new colour brings "Copy" back at once.
  const copied = copiedCode === code;

  useEffect(() => {
    if (!copiedCode) return;
    const timer = setTimeout(() => setCopiedCode(""), 2000);
    return () => clearTimeout(timer);
  }, [copiedCode]);

  return (
    <button
      type="button"
      title={code}
      aria-label={copied ? "Copied" : "Copy the custom colours as props"}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(code);
          setCopiedCode(code);
        } catch {
          // Clipboard unavailable; the colours stay readable in the picker.
        }
      }}
      className={`${SLOT} bg-foreground text-background`}
    >
      <CopyIcon copied={copied} className="size-3.5 max-sm:hidden" />
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

function ChartToggle({
  label,
  pressed,
  onPressedChange,
  children,
}: {
  label: string;
  pressed: boolean;
  onPressedChange: (pressed: boolean) => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      onClick={() => onPressedChange(!pressed)}
      className="text-muted-foreground hover:text-foreground aria-pressed:bg-muted aria-pressed:text-foreground focus-visible:outline-ring grid h-8 w-8 cursor-pointer place-items-center rounded-full transition-[color,background-color,scale] duration-150 outline-none focus-visible:outline-2 focus-visible:outline-solid active:scale-[0.97] motion-reduce:transition-none"
    >
      {children}
    </button>
  );
}

/**
 * Live demo: real candles for four coins from the Binance public feed. The chart
 * renders immediately and covers the first fetch with its own loading state,
 * so no prices are invented here.
 */
export default function CandlestickChartDemo() {
  const [coin, setCoin] = useState(COINS[0]);
  const feed = useLiveCandles({ symbol: `${coin.symbol}USDT` });
  const [volume, setVolume] = useState(false);
  const [hollow, setHollow] = useState(false);
  const [palette, setPalette] = useState<CandlePalette | "custom">("neon");
  const [custom, setCustom] = useState({ up: "#22d3ee", down: "#f97316" });
  const colors =
    palette === "custom"
      ? { upColor: custom.up, downColor: custom.down }
      : { palette };
  const changeCustom = (next: Partial<typeof custom>) => {
    setCustom({ ...custom, ...next });
    setPalette("custom");
  };

  return (
    <div className="flex w-full max-w-[760px] flex-col items-center gap-3">
      <div className="flex w-full flex-wrap items-center justify-between gap-y-1">
        <MotionConfig reducedMotion="user">
          <div role="group" aria-label="Coin" className="isolate flex gap-1">
            {COINS.map((item) => {
              const active = item === coin;
              return (
                <button
                  key={item.symbol}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCoin(item)}
                  className={`${PILL} hover:text-foreground aria-pressed:text-foreground focus-visible:outline-ring relative z-[1] cursor-pointer pl-2 outline-none focus-visible:outline-2 focus-visible:outline-solid active:scale-[0.97] aria-pressed:z-0`}
                >
                  {active ? (
                    <motion.span
                      layoutId="candlestick-demo-coin"
                      className="bg-muted absolute inset-0 rounded-full"
                      transition={{
                        type: "spring",
                        visualDuration: 0.25,
                        bounce: 0,
                      }}
                    />
                  ) : null}
                  <span className="relative flex items-center gap-1.5">
                    <CoinIcon image={item.image} size={20} />
                    {item.symbol}
                  </span>
                </button>
              );
            })}
          </div>
        </MotionConfig>
        <div
          role="group"
          aria-label="Candle colours"
          className="flex flex-wrap items-center gap-1 max-sm:w-full"
        >
          <div className="flex min-w-[196px] max-sm:flex-1">
            {PALETTE_NAMES.map(([name, label]) => (
              <button
                key={name}
                type="button"
                aria-label={label}
                title={label}
                aria-pressed={palette === name}
                onClick={() => setPalette(name)}
                className={`${candlePalettes[name]} hover:bg-muted/60 aria-pressed:bg-muted focus-visible:outline-ring flex h-9 w-8 cursor-pointer items-center justify-center gap-0.5 rounded-full transition-[background-color,scale] duration-150 outline-none focus-visible:outline-2 focus-visible:outline-solid active:scale-[0.97] motion-reduce:transition-none max-sm:w-auto max-sm:flex-1`}
              >
                <span className="h-4 w-1.5 rounded-full bg-(--cc-up)" />
                <span className="h-4 w-1.5 rounded-full bg-(--cc-down)" />
              </button>
            ))}
          </div>
          <div
            className={`${PILL} pr-1 pl-2 max-sm:gap-1.5 ${palette === "custom" ? "bg-muted text-foreground" : ""}`}
          >
            <ColorDot
              label="Up candle colour"
              value={custom.up}
              onOpen={() => setPalette("custom")}
              onChange={(up) => changeCustom({ up })}
            />
            <ColorDot
              label="Down candle colour"
              value={custom.down}
              onOpen={() => setPalette("custom")}
              onChange={(down) => changeCustom({ down })}
            />
            {palette === "custom" ? (
              <CopyColors up={custom.up} down={custom.down} />
            ) : (
              <button
                type="button"
                onClick={() => setPalette("custom")}
                className={`${SLOT} hover:text-foreground`}
              >
                Custom
              </button>
            )}
          </div>
        </div>
      </div>
      <CandlestickChart
        symbol={coin.symbol}
        quote="USDT"
        icon={<CoinIcon image={coin.image} size={28} />}
        height={260}
        visibleCandles={48}
        showVolume={volume}
        candleStyle={hollow ? "hollow" : "solid"}
        actions={
          <>
            <ChartToggle
              label="Volume"
              pressed={volume}
              onPressedChange={setVolume}
            >
              <ChartNoAxesColumn className="h-4 w-4" />
            </ChartToggle>
            <ChartToggle
              label="Hollow candles"
              pressed={hollow}
              onPressedChange={setHollow}
            >
              <ChartCandlestick className="h-4 w-4" />
            </ChartToggle>
          </>
        }
        {...colors}
        {...feed}
      />
    </div>
  );
}
