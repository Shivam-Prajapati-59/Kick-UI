"use client";

import { useEffect, useRef, useState } from "react";
import {
  motion,
  useAnimationFrame,
  useInView,
  useMotionValue,
} from "motion/react";
import { Pause, Play } from "lucide-react";
import { formatPrice, markets, type Market } from "../data";

const SPEED = 55; // pixels per second

function MarketCell({ market }: { market: Market }) {
  const up = market.change24h >= 0;

  return (
    <li className="border-border flex shrink-0 items-center gap-2.5 border-r px-4 py-2.5">
      <span className="text-muted-foreground font-mono text-[11px] tracking-[0.12em] uppercase">
        {market.symbol}-PERP
      </span>
      <span className="font-mono text-[11px] tabular-nums">
        {formatPrice(market.markPrice)}
      </span>
      {/* Each theme gets a shade of the brand colour that keeps 11px text
          above 4.5:1 on the ticker strip. */}
      <span
        className={
          up
            ? "font-mono text-[11px] text-[color-mix(in_oklch,var(--halyard-long)_90%,black)] tabular-nums dark:text-[var(--halyard-long)]"
            : "font-mono text-[11px] text-[var(--halyard-short)] tabular-nums dark:text-[color-mix(in_oklch,var(--halyard-short)_85%,white)]"
        }
      >
        {up ? "+" : ""}
        {market.change24h.toFixed(2)}%
      </span>
    </li>
  );
}

function TickerTrack() {
  const x = useMotionValue(0);
  const copyRef = useRef<HTMLUListElement>(null);
  const loopWidth = useRef(0);
  const regionRef = useRef<HTMLDivElement>(null);
  const inView = useInView(regionRef);
  // Hover, keyboard focus and an explicit pause are tracked separately; the
  // strip moves only when none of them holds it.
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const paused = hovered || focused || userPaused;

  useEffect(() => {
    const element = copyRef.current;
    if (!element) return;
    const measure = () => {
      loopWidth.current = element.offsetWidth;
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useAnimationFrame((_, delta) => {
    if (paused || !inView || loopWidth.current === 0) return;
    const step = (Math.min(delta, 64) / 1000) * SPEED;
    let next = x.get() - step;
    if (next <= -loopWidth.current) next += loopWidth.current;
    x.set(next);
  });

  return (
    // Moving content must be stoppable: the button pauses it until resumed,
    // and hover, keyboard focus or a tap also hold it.
    <div
      ref={regionRef}
      role="region"
      aria-label="Market prices"
      className="border-border bg-muted/30 flex border-t"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    >
      <div
        className="min-w-0 flex-1 overflow-hidden"
        onTouchStart={() => setUserPaused((value) => !value)}
      >
        <motion.div style={{ x }} className="flex w-max">
          <ul ref={copyRef} className="flex shrink-0">
            {markets.map((market) => (
              <MarketCell key={market.symbol} market={market} />
            ))}
          </ul>
          <ul aria-hidden="true" className="flex shrink-0">
            {markets.map((market) => (
              <MarketCell key={`copy-${market.symbol}`} market={market} />
            ))}
          </ul>
        </motion.div>
      </div>
      <button
        type="button"
        onClick={() => setUserPaused((value) => !value)}
        aria-label={userPaused ? "Play market ticker" : "Pause market ticker"}
        className="border-border text-muted-foreground hover:text-foreground grid w-10 shrink-0 place-items-center border-l transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[var(--halyard-accent)] focus-visible:ring-inset"
      >
        {userPaused ? (
          <Play aria-hidden="true" className="size-3.5" />
        ) : (
          <Pause aria-hidden="true" className="size-3.5" />
        )}
      </button>
    </div>
  );
}

function StaticTicker() {
  return (
    <div className="border-border bg-muted/30 border-t">
      <ul aria-label="Market prices" className="flex flex-wrap">
        {markets.map((market) => (
          <MarketCell key={market.symbol} market={market} />
        ))}
      </ul>
    </div>
  );
}

export function Ticker() {
  // Read the preference after mount so server and client markup match.
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  return reduced ? <StaticTicker /> : <TickerTrack />;
}
