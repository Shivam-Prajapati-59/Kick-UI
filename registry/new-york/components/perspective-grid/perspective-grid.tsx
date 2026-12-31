"use client";

import React, { useState } from "react";
import {
  motion,
  MotionConfig,
  useReducedMotion,
  type Variants,
} from "motion/react";
import { cn } from "@/lib/utils";

export interface Chain {
  /** Unique key for the chain. */
  id: number;
  /** Chain name; also the logo's alt text. */
  name: string;
  /** Ticker shown in the fallback tile, and the key for its color. */
  symbol: string;
  /** Logo URL; when missing or broken, the symbol tile is shown instead. */
  logo?: string;
}

const defaultChains: Chain[] = [
  { id: 1, name: "Bitcoin", symbol: "BTC", logo: "/assets/chains/bitcoin.png" },
  {
    id: 2,
    name: "Ethereum",
    symbol: "ETH",
    logo: "/assets/chains/ethereum.png",
  },
  { id: 3, name: "BNB Chain", symbol: "BNB", logo: "/assets/chains/bnb.png" },
  { id: 4, name: "Solana", symbol: "SOL", logo: "/assets/chains/solana.png" },
  { id: 5, name: "Polygon", symbol: "POL", logo: "/assets/chains/polygon.png" },
  {
    id: 6,
    name: "Avalanche",
    symbol: "AVAX",
    logo: "/assets/chains/avalanche.png",
  },
  {
    id: 7,
    name: "Arbitrum",
    symbol: "ARB",
    logo: "/assets/chains/arbitrum.png",
  },
  {
    id: 8,
    name: "Optimism",
    symbol: "OP",
    logo: "/assets/chains/optimism.png",
  },
  {
    id: 9,
    name: "Base",
    symbol: "BASE",
    logo: "/assets/chains/base-square.png",
  },
  { id: 10, name: "Sui", symbol: "SUI", logo: "/assets/chains/sui.png" },
  { id: 11, name: "Aptos", symbol: "APT", logo: "/assets/chains/aptos.png" },
  { id: 12, name: "Cosmos", symbol: "ATOM", logo: "/assets/chains/cosmos.png" },
  {
    id: 13,
    name: "Polkadot",
    symbol: "DOT",
    logo: "/assets/chains/polkadot.png",
  },
  {
    id: 14,
    name: "Near Protocol",
    symbol: "NEAR",
    logo: "/assets/chains/near.png",
  },
  { id: 15, name: "Tron", symbol: "TRX", logo: "/assets/chains/tron.png" },
  {
    id: 16,
    name: "Filecoin",
    symbol: "FIL",
    logo: "/assets/chains/filecoin.png",
  },
  {
    id: 17,
    name: "Celestia",
    symbol: "TIA",
    logo: "/assets/chains/celestia.png",
  },
  {
    id: 18,
    name: "Injective",
    symbol: "INJ",
    logo: "/assets/chains/injective.png",
  },
  {
    id: 19,
    name: "Cardano",
    symbol: "ADA",
    logo: "/assets/chains/cardano.png",
  },
  {
    id: 20,
    name: "Toncoin",
    symbol: "TON",
    logo: "/assets/chains/toncoin.png",
  },
  {
    id: 21,
    name: "Starknet",
    symbol: "STRK",
    logo: "/assets/chains/starknet.png",
  },
  { id: 22, name: "zkSync", symbol: "ZK", logo: "/assets/chains/zksync.png" },
  {
    id: 23,
    name: "Internet Computer",
    symbol: "ICP",
    logo: "/assets/chains/icp.png",
  },
  { id: 24, name: "Sei", symbol: "SEI", logo: "/assets/chains/sei.png" },
];

const chainColors: Record<string, string> = {
  BTC: "#f7931a",
  ETH: "#627eea",
  BNB: "#f0b90b",
  SOL: "#9945ff",
  POL: "#8247e5",
  AVAX: "#e84142",
  ARB: "#2d374b",
  OP: "#ff0420",
  BASE: "#0000ff",
  SUI: "#4da2ff",
  APT: "#00bfa5",
  ATOM: "#2e3148",
  DOT: "#e6007a",
  NEAR: "#00ec97",
  TRX: "#ef0027",
  FIL: "#0090ff",
  TIA: "#7b2fe9",
  INJ: "#00f2fe",
  ADA: "#0033ad",
  TON: "#0098ea",
  STRK: "#08a4d4",
  ZK: "#1755f4",
  ICP: "#3b00b9",
  SEI: "#8c1c40",
};

// Cards follow each other 40ms apart. Longer lists close that gap, so the last
// card never waits more than about 0.6 seconds.
const containerVariants = (count: number): Variants => ({
  hidden: {},
  visible: {
    transition: { staggerChildren: Math.min(0.04, 0.6 / Math.max(count, 1)) },
  },
});

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 24, scale: 0.9 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { type: "spring", stiffness: 300, damping: 35 },
  },
};

// The lift on hover. "visible" is the resting state it comes back to.
const liftVariants: Variants = {
  visible: { y: 0, scale: 1 },
  hover: { y: -7, scale: 1.02 },
};

/**
 * One chain. The outer box stays put and listens for hover while the tile
 * and its shadow lift inside it. If the box itself moved, it would slide out from under the
 * pointer at its bottom edge and flicker.
 */
function ChainCard({ chain }: { chain: Chain }) {
  const reduced = useReducedMotion();
  const [failedLogo, setFailedLogo] = useState<string>();

  return (
    <motion.div
      variants={itemVariants}
      whileHover={reduced ? undefined : "hover"}
      className="group relative mx-auto aspect-square w-full max-w-16 md:max-w-28"
    >
      <motion.div
        variants={liftVariants}
        transition={{ type: "spring", stiffness: 400, damping: 40 }}
        className="absolute inset-0"
      >
        <div
          className="pointer-events-none absolute inset-x-0 z-10 mx-auto rounded-full bg-[radial-gradient(rgba(0,0,0,0.5)_0%,rgba(0,0,0,0.2)_60%,transparent_80%)] opacity-30 blur-[1px] transition-[opacity,filter,scale] duration-300 group-hover:opacity-70 group-hover:blur-[3px] motion-safe:group-hover:scale-x-110 motion-safe:group-hover:scale-y-150 dark:bg-[radial-gradient(rgba(180,180,200,0.25)_0%,rgba(180,180,200,0.08)_60%,transparent_80%)]"
          style={{
            bottom: "0",
            width: "80%",
            height: "10%",
            transform: "translateY(60%)",
          }}
        />

        <div className="absolute inset-0 z-10 flex items-center justify-center overflow-hidden rounded-[1.25rem] border-[0.5px] border-[#f9f6f6] bg-white transition-colors duration-300 hover:border-[#f2efef] dark:border-[#1a1a1f] dark:bg-[#0c0c0e] dark:hover:border-[#2b2b36]">
          {chain.logo && chain.logo !== failedLogo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              // A logo can fail before React is ready to hear onError.
              ref={(img) => {
                if (img?.complete && !img.naturalWidth)
                  setFailedLogo(chain.logo);
              }}
              src={chain.logo}
              alt={chain.name}
              loading="lazy"
              className="h-[88%] w-[88%] object-contain"
              onError={() => setFailedLogo(chain.logo)}
            />
          ) : (
            <div
              className="flex h-full w-full items-center justify-center rounded-[1.25rem] text-[10px] font-bold text-white md:text-sm"
              style={{ backgroundColor: chainColors[chain.symbol] || "#666" }}
            >
              {chain.symbol}
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}

export interface PerspectiveGridProps {
  /** Chain records rendered as cards. Defaults to 24 built-in chains. */
  chains?: Chain[];
  /** Heading above the grid; a string is split on "<br />" into lines. */
  title?: React.ReactNode;
  /** Small line above the heading. Defaults to "Multi-chain ecosystem >". */
  subtitle?: React.ReactNode;
  /** Additional classes for the root, merged with cn. */
  className?: string;
  /** Additional classes for the grid container, merged with cn. */
  gridClassName?: string;
}

/**
 * A heading over chain logos laid out on a plane that tilts away. The cards
 * rise in one after another the first time the section scrolls into view.
 */
export default function PerspectiveGrid({
  chains = defaultChains,
  title = "Any transaction on any chain,<br />all from one place.",
  subtitle = "Multi-chain ecosystem >",
  className,
  gridClassName,
}: PerspectiveGridProps) {
  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: "-50px" }}
        variants={containerVariants(1)}
        // No bottom padding: the tilt already leaves space under the cards.
        className={cn("relative w-full overflow-hidden pt-6", className)}
      >
        <div className="flex w-full flex-col items-center justify-center px-4 md:px-6">
          <motion.div
            variants={itemVariants}
            className="z-10 flex flex-col items-center text-center"
          >
            <p className="text-primary text-sm font-medium md:text-[17px]">
              {subtitle}
            </p>
            <h2 className="text-2xl leading-[1.1] font-medium tracking-tight text-balance md:text-[2.5rem]">
              {typeof title === "string"
                ? title.split("<br />").map((part, i) => (
                    <React.Fragment key={i}>
                      {i > 0 && <br />}
                      {part}
                    </React.Fragment>
                  ))
                : title}
            </h2>
          </motion.div>

          <div
            style={{ perspective: "1000px" }}
            className="w-full max-w-5xl px-4 md:px-[8%] lg:px-10"
          >
            <motion.div
              // Tilting leaves empty space above the grid; the shift closes it.
              style={{ y: "-10%", rotateX: 45 }}
              variants={containerVariants(chains.length)}
              className={cn(
                "mx-auto grid w-full grid-cols-4 gap-x-4 gap-y-6 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-8 lg:gap-x-3 lg:gap-y-6",
                gridClassName,
              )}
            >
              {chains.map((chain) => (
                <ChainCard key={chain.id} chain={chain} />
              ))}
            </motion.div>
          </div>
        </div>
      </motion.div>
    </MotionConfig>
  );
}
