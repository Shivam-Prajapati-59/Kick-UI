import Image from "next/image";
import { ArrowDownLeft, ArrowUpRight, Plus, X } from "lucide-react";

const SOL = "https://assets.coingecko.com/coins/images/4128/large/solana.png";
const USDC = "https://assets.coingecko.com/coins/images/6319/large/USDC.png";

const actions = [
  { label: "Fund", icon: Plus },
  { label: "Send", icon: ArrowUpRight },
  { label: "Receive", icon: ArrowDownLeft },
];

const tokens = [
  { symbol: "SOL", logo: SOL, amount: "3.4236", usd: "$198.71" },
  { symbol: "USDC", logo: USDC, amount: "22.00", usd: "$22.00" },
];

export function EmbeddedWalletStill() {
  return (
    <div
      className="flex size-full items-center justify-center p-3"
      aria-hidden="true"
    >
      <div className="border-border/60 bg-card w-full max-w-[230px] rounded-[20px] border p-2.5 shadow-sm">
        <div className="flex items-center gap-1.5">
          <span className="bg-muted text-foreground grid size-5 place-items-center rounded-full text-[9px] font-semibold">
            M
          </span>
          <p className="text-muted-foreground min-w-0 flex-1 truncate text-[9px]">
            maya@kickui.xyz
          </p>
          <X className="text-muted-foreground size-3" />
        </div>

        <p className="text-foreground mt-2.5 text-xl leading-none font-semibold tracking-tight tabular-nums">
          $236.32
        </p>
        <p className="mt-1 text-[8px] text-emerald-600 tabular-nums dark:text-emerald-400">
          +$2.37 (1.01%) Today
        </p>

        <div className="mt-2.5 grid grid-cols-3 gap-1">
          {actions.map(({ label, icon: Icon }) => (
            <span
              key={label}
              className="bg-background/70 border-border/60 flex flex-col items-center gap-0.5 rounded-[10px] border py-1.5 dark:bg-white/[0.04]"
            >
              <Icon className="text-foreground size-3" />
              <span className="text-foreground text-[8px] font-medium">
                {label}
              </span>
            </span>
          ))}
        </div>

        <div className="mt-2.5 flex items-center gap-1">
          <p className="text-foreground text-[8px] font-semibold">
            Main wallet
          </p>
          <span className="bg-muted text-muted-foreground rounded-full px-1 text-[7px]">
            Solana
          </span>
        </div>
        <div className="bg-background/70 border-border/60 mt-1 rounded-[10px] border px-1.5 py-0.5 dark:bg-white/[0.04]">
          {tokens.map((token) => (
            <div key={token.symbol} className="flex items-center gap-1.5 py-1">
              <Image
                src={token.logo}
                alt=""
                width={14}
                height={14}
                className="size-3.5 rounded-full"
              />
              <span className="text-foreground flex-1 text-[9px] font-medium">
                {token.symbol}
              </span>
              <span className="text-right leading-tight">
                <span className="text-foreground block text-[8px] font-medium tabular-nums">
                  {token.usd}
                </span>
                <span className="text-muted-foreground block text-[7px] tabular-nums">
                  {token.amount}
                </span>
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
