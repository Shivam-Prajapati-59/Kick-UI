// Static catalog thumbnail: a compact ETH order book with cumulative depth.
const MID = 3_412.5;

const ASKS = [
  { px: 3412.75, sz: 3.64 },
  { px: 3413.25, sz: 11.42 },
  { px: 3413.75, sz: 7.93 },
  { px: 3414.25, sz: 5.18 },
];
const BIDS = [
  { px: 3412.25, sz: 4.21 },
  { px: 3411.75, sz: 9.84 },
  { px: 3411.25, sz: 15.12 },
  { px: 3410.75, sz: 6.43 },
];

const price = (value: number) =>
  value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
const size = (value: number) => value.toFixed(2);

function withTotals(levels: { px: number; sz: number }[]) {
  let total = 0;
  return levels.map((level) => {
    total += level.sz;
    return { ...level, total };
  });
}

// Asks render deepest first so the best prices sit against the spread.
const ASK_ROWS = withTotals(ASKS).reverse();
const BID_ROWS = withTotals(BIDS);
const MAX_TOTAL = Math.max(
  ASK_ROWS[0]?.total ?? 0,
  BID_ROWS[BID_ROWS.length - 1]?.total ?? 0,
);

function Row({
  row,
  side,
}: {
  row: { px: number; sz: number; total: number };
  side: "bid" | "ask";
}) {
  return (
    <div className="relative grid h-[13px] grid-cols-3 items-center px-3 text-[8px] leading-none tabular-nums">
      <span
        aria-hidden="true"
        className={`absolute inset-y-0 right-0 ${
          side === "bid"
            ? "bg-[oklch(0.542_0.150_149.3)]/[0.12] dark:bg-[oklch(0.733_0.197_149.3)]/[0.18]"
            : "bg-[oklch(0.582_0.192_37.7)]/[0.12] dark:bg-[oklch(0.693_0.202_37.7)]/[0.18]"
        }`}
        style={{ width: `${(row.total / MAX_TOTAL) * 100}%` }}
      />
      <span
        className={`relative ${
          side === "bid"
            ? "text-[oklch(0.509_0.150_149.3)] dark:text-[oklch(0.733_0.197_149.3)]"
            : "text-[oklch(0.546_0.192_37.7)] dark:text-[oklch(0.693_0.202_37.7)]"
        }`}
      >
        {price(row.px)}
      </span>
      <span className="text-foreground relative text-right">
        {size(row.sz)}
      </span>
      <span className="text-muted-foreground relative text-right">
        {size(row.total)}
      </span>
    </div>
  );
}

export function OrderBookStill() {
  return (
    <div
      className="flex size-full items-center justify-center p-3"
      aria-hidden="true"
    >
      <div className="border-border bg-card w-full max-w-[260px] overflow-hidden rounded-xl border shadow-sm">
        <div className="border-border flex items-center justify-between border-b px-3 py-1">
          <span className="text-foreground text-[10px] leading-none font-semibold">
            Order book
          </span>
          <span className="border-border text-muted-foreground rounded px-1 py-0.5 text-[7px] font-semibold">
            ETH
          </span>
        </div>

        <div className="text-muted-foreground grid grid-cols-3 px-3 py-0.5 text-[7px] leading-none">
          <span>Price</span>
          <span className="text-right">Size (ETH)</span>
          <span className="text-right">Total (ETH)</span>
        </div>

        <div className="flex flex-col">
          {ASK_ROWS.map((row) => (
            <Row key={row.px} row={row} side="ask" />
          ))}
        </div>

        <div className="bg-muted/50 flex h-[18px] items-center justify-between px-3">
          <span className="text-[10px] font-semibold tabular-nums">
            {price(MID)}
          </span>
          <span className="text-muted-foreground text-[7px] tabular-nums">
            Spread 0.50 (0.015%)
          </span>
        </div>

        <div className="flex flex-col">
          {BID_ROWS.map((row) => (
            <Row key={row.px} row={row} side="bid" />
          ))}
        </div>

        <div className="px-3 pt-1 pb-1">
          <div className="mb-0.5 flex justify-between text-[6.5px] leading-none tabular-nums">
            <span className="text-[oklch(0.509_0.150_149.3)] dark:text-[oklch(0.733_0.197_149.3)]">
              B 56%
            </span>
            <span className="text-[oklch(0.546_0.192_37.7)] dark:text-[oklch(0.693_0.202_37.7)]">
              S 44%
            </span>
          </div>
          <div className="flex h-[3px] gap-px overflow-hidden rounded-full">
            <span className="w-[56%] rounded-full bg-[oklch(0.542_0.150_149.3)] dark:bg-[oklch(0.733_0.197_149.3)]" />
            <span className="flex-1 rounded-full bg-[oklch(0.582_0.192_37.7)] dark:bg-[oklch(0.693_0.202_37.7)]" />
          </div>
        </div>
      </div>
    </div>
  );
}
