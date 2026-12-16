"use client";

import { useEffect, useState } from "react";
import {
  OrderBook,
  type OrderBookLevel,
} from "@registry/new-york/components/order-book/order-book";
import { DemoStateSwitcher } from "./shared/demo-state-switcher";

const STATES = ["ready", "loading", "failed"] as const;

const MID = 3_412.5;
const TICK = 0.5;

// Deterministic demo book: sizes from a seeded generator, no network.
function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1_664_525 + 1_013_904_223) % 4_294_967_296;
    return state / 4_294_967_296;
  };
}

function makeBook(seed: number) {
  const random = seeded(seed);
  const side = (direction: 1 | -1): OrderBookLevel[] =>
    Array.from({ length: 25 }, (_, i) => ({
      px: MID + direction * (TICK / 2 + i * TICK),
      sz: Number((0.4 + random() * 18 + i * 0.6).toFixed(3)),
    }));
  return { bids: side(-1), asks: side(1) };
}

export default function OrderBookDemo() {
  const [seed, setSeed] = useState(7);
  const [unit, setUnit] = useState<"base" | "quote">("base");
  const [picked, setPicked] = useState<number | null>(null);
  const [status, setStatus] = useState<(typeof STATES)[number]>("ready");
  const book = makeBook(seed);

  // Sizes refresh once a second, like a live feed; paused for reduced motion.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => setSeed((value) => value + 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="flex w-full max-w-sm flex-col items-center gap-3">
      <div className="border-border bg-card text-card-foreground flex h-[460px] w-full flex-col overflow-hidden rounded-xl border">
        <div className="border-border flex h-10 shrink-0 items-center justify-between border-b px-3">
          <span className="text-sm font-medium">Order book</span>
          <button
            type="button"
            onClick={() =>
              setUnit((value) => (value === "base" ? "quote" : "base"))
            }
            aria-label={`Show sizes in ${unit === "base" ? "USD" : "ETH"}`}
            className="border-border text-muted-foreground hover:text-foreground focus-visible:outline-ring h-6 rounded-md border px-1.5 text-xs font-semibold transition-colors outline-none focus-visible:outline-2 focus-visible:outline-solid"
          >
            {unit === "base" ? "ETH" : "USD"}
          </button>
        </div>
        <OrderBook
          bids={book.bids}
          asks={book.asks}
          status={status}
          onRetry={() => setStatus("ready")}
          sizeLabel="ETH"
          unit={unit}
          onPriceClick={setPicked}
          className="flex-1"
        />
        <p
          aria-live="polite"
          className="border-border text-muted-foreground border-t px-3 py-2 text-xs tabular-nums"
        >
          {picked == null
            ? "Click a level to use its price."
            : `Limit price set to ${picked.toFixed(2)}`}
        </p>
      </div>
      <DemoStateSwitcher value={status} onChange={setStatus} options={STATES} />
    </div>
  );
}
