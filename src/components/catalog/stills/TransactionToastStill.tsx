import type { ReactNode } from "react";
import { Check, Loader2 } from "lucide-react";

const BTC = "https://assets.coingecko.com/coins/images/1/large/bitcoin.png";
const SOLANA =
  "https://assets.coingecko.com/asset_platforms/images/5/large/solana.png";
const ARBITRUM =
  "https://assets.coingecko.com/asset_platforms/images/33/large/AO_logomark.png";
const HYPERLIQUID =
  "https://assets.coingecko.com/asset_platforms/images/243/large/hyperliquid.png";

const CHAINS = [SOLANA, ARBITRUM, HYPERLIQUID];

// The collapsed card's hairline, contact and ambient shadows.
const SHADOW =
  "shadow-[0_0_0_1px_rgb(0_0_0/0.06),0_1px_2px_rgb(0_0_0/0.05),0_6px_18px_-6px_rgb(0_0_0/0.12)] dark:shadow-[0_0_0_1px_rgb(255_255_255/0.09),inset_0_1px_0_rgb(255_255_255/0.07),0_1px_2px_rgb(0_0_0/0.5),0_8px_24px_-6px_rgb(0_0_0/0.55)]";

function Bar({ percent, tint }: { percent: number; tint: string }) {
  return (
    <span className="bg-muted block h-2 w-12 overflow-hidden rounded-full">
      <span
        style={{ width: `${percent}%` }}
        className={`block h-full rounded-full ${tint}`}
      />
    </span>
  );
}

function Chip({ logo, title }: { logo: string; title: string }) {
  return (
    <span className="bg-foreground/[0.06] flex min-w-0 items-center gap-1.5 rounded-lg px-2 py-1">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={logo}
        loading="lazy"
        alt=""
        className="size-4 shrink-0 rounded-full object-cover"
      />
      <span className="truncate text-sm font-medium">{title}</span>
    </span>
  );
}

function ChainDots() {
  return (
    <span className="flex shrink-0 -space-x-1.5">
      {CHAINS.map((icon) => (
        <span
          key={icon}
          className="border-card bg-foreground/[0.06] grid size-5 shrink-0 place-items-center overflow-hidden rounded-full border-2"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={icon}
            alt=""
            loading="lazy"
            className="size-full object-cover"
          />
        </span>
      ))}
    </span>
  );
}

function Card({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      style={{ borderRadius: 18 }}
      className={`bg-card text-foreground overflow-hidden p-3 ${SHADOW} ${className}`}
    >
      {children}
    </div>
  );
}

export function TransactionToastStill() {
  return (
    <div
      className="flex size-full items-center justify-center p-3"
      aria-hidden="true"
    >
      {/* Real toast size, shrunk to the card like the other stills. */}
      <div className="relative w-[340px] shrink-0 scale-[0.82]">
        <Card className="absolute inset-x-0 -top-6 origin-top scale-[0.92] opacity-90">
          <div className="flex items-center gap-2">
            <Chip logo={SOLANA} title="Swap SOL → USDC" />
            <span className="ml-auto flex shrink-0 items-center gap-2 text-sm">
              <Bar percent={100} tint="bg-green-500" />
              <span className="tabular-nums">100%</span>
            </span>
          </div>

          <div className="text-muted-foreground mt-2.5 flex items-center gap-2 text-sm">
            <span className="grid size-4 shrink-0 place-items-center rounded-full bg-green-500/15 text-green-600 dark:text-green-400">
              <Check className="size-3" strokeWidth={3.5} aria-hidden />
            </span>
            <span className="text-foreground truncate font-medium">
              Complete
            </span>
            <span className="ml-auto shrink-0 text-xs whitespace-nowrap">
              Done
            </span>
          </div>
        </Card>

        <Card className="relative z-10">
          <div className="flex items-center gap-2">
            <Chip logo={BTC} title="Long BTC 5x · $500" />
            <span className="ml-auto flex shrink-0 items-center gap-2 text-sm">
              <Bar percent={50} tint="bg-amber-500" />
              <span className="tabular-nums">50%</span>
            </span>
          </div>

          <div className="text-muted-foreground mt-2.5 flex items-center gap-2 text-sm">
            <Loader2 className="size-4 shrink-0" aria-hidden />
            <span className="text-foreground truncate font-medium">
              Bridge to Arbitrum
            </span>
            <span className="ml-auto shrink-0 text-xs whitespace-nowrap">
              ~12s left
            </span>
            <ChainDots />
          </div>
        </Card>
      </div>
    </div>
  );
}
