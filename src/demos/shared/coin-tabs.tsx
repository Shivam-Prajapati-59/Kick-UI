"use client";

import { useId } from "react";
import Image from "next/image";
import { motion, MotionConfig } from "motion/react";

const ICONS = "https://assets.coingecko.com/coins/images";
export const COINS = [
  { symbol: "BTC", image: `${ICONS}/1/large/bitcoin.png` },
  { symbol: "ETH", image: `${ICONS}/279/large/ethereum.png` },
  { symbol: "SOL", image: `${ICONS}/4128/large/solana.png` },
  { symbol: "BNB", image: `${ICONS}/825/large/bnb-icon2_2x.png` },
];
export type Coin = (typeof COINS)[number];

export function CoinIcon({ coin, size }: { coin: Coin; size: number }) {
  return (
    <Image
      src={coin.image}
      alt=""
      width={size}
      height={size}
      className="rounded-full"
    />
  );
}

/** Coin row shared by the chart demos. */
export function CoinTabs({
  value,
  onValueChange,
}: {
  value: Coin;
  onValueChange: (coin: Coin) => void;
}) {
  const pillId = useId();
  return (
    <MotionConfig reducedMotion="user">
      <div role="group" aria-label="Coin" className="isolate flex gap-1">
        {COINS.map((coin) => {
          const active = coin === value;
          return (
            <button
              key={coin.symbol}
              type="button"
              aria-pressed={active}
              onClick={() => onValueChange(coin)}
              className="text-muted-foreground hover:text-foreground aria-pressed:text-foreground focus-visible:outline-ring relative z-[1] flex h-9 cursor-pointer items-center rounded-full pr-3 pl-2 text-[13px] font-medium transition-[color,scale] duration-150 outline-none focus-visible:outline-2 focus-visible:outline-solid active:scale-[0.97] aria-pressed:z-0 motion-reduce:transition-none"
            >
              {active ? (
                <motion.span
                  layoutId={pillId}
                  className="bg-muted absolute inset-0 rounded-full"
                  transition={{
                    type: "spring",
                    visualDuration: 0.25,
                    bounce: 0,
                  }}
                />
              ) : null}
              <span className="relative flex items-center gap-1.5">
                <CoinIcon coin={coin} size={20} />
                {coin.symbol}
              </span>
            </button>
          );
        })}
      </div>
    </MotionConfig>
  );
}
