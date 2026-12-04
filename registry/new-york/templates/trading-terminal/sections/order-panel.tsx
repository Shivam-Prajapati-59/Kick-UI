"use client";

import { useEffect, useRef, useState } from "react";
import { Info, Loader2, Tag } from "lucide-react";
import { useReducedMotion } from "motion/react";
import type { Fill, Token } from "../data";
import { feeRate, presets } from "../data";
import { formatAmount, formatUsd } from "../primitives";

type Side = "buy" | "sell";

interface OrderPanelProps {
  token: Token;
  price: number;
  cash: number;
  /** The balance isn't known here: skip balance checks and hide it. */
  cashUnknown?: boolean;
  /** Places the order; resolves to an error message, or null when filled. */
  onPlace: (order: Fill) => Promise<string | null>;
  /** Surfaces errors that outlive this panel, such as after unmount. */
  onError?: (message: string) => void;
}

function sanitize(raw: string, decimals: number) {
  if (raw === "") return "";
  if (!/^\d*(?:\.\d*)?$/.test(raw)) return raw;
  const [whole = "", ...rest] = raw.split(".");
  if (rest.length === 0) return whole;
  return `${whole}.${rest[0].slice(0, decimals)}`;
}

function isAmountFormatValid(value: string) {
  return /^\d*(?:\.\d{0,2})?$/.test(value);
}

function parseNum(value: string) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

export function OrderPanel({
  token,
  price,
  cash,
  cashUnknown,
  onPlace,
  onError,
}: OrderPanelProps) {
  const reduceMotion = useReducedMotion();
  const [side, setSide] = useState<Side>("buy");
  const [amount, setAmount] = useState("");
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState("");
  const [statusBad, setStatusBad] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const statusRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (statusRef.current) clearTimeout(statusRef.current);
    };
  }, []);

  const amountInvalid = amount !== "" && !isAmountFormatValid(amount);
  const usd = amountInvalid ? 0 : parseNum(amount);
  const fee = usd * feeRate;
  const receive = price > 0 ? (usd * (1 - feeRate)) / price : 0;
  const impact = token.liquidity > 0 ? (usd / token.liquidity) * 100 : 0;

  let disabledReason = "";
  if (pending) disabledReason = "Placing order…";
  else if (amountInvalid) disabledReason = "Enter a valid amount";
  else if (usd <= 0) disabledReason = "Enter amount";
  else if (!cashUnknown && usd > cash) disabledReason = "Insufficient balance";
  // A custom data source can report 0 or NaN; never book an unpriced order.
  else if (!(Number.isFinite(price) && price > 0))
    disabledReason = "Price unavailable";

  const flash = (message: string, bad: boolean) => {
    setStatus(message);
    setStatusBad(bad);
    if (statusRef.current) clearTimeout(statusRef.current);
    statusRef.current = setTimeout(() => {
      setStatus("");
      setStatusBad(false);
    }, 3000);
  };

  async function submit() {
    if (disabledReason) return;
    const submittedAmount = amount;
    setPending(true);
    setStatus("");
    setStatusBad(false);
    const order: Fill = {
      tokenId: token.id,
      symbol: token.symbol,
      side,
      type: "market",
      usd,
      amount: receive,
      price,
    };
    let error: string | null = null;
    try {
      error = await onPlace(order);
    } catch (reason) {
      error = reason instanceof Error ? reason.message : "Order failed";
    } finally {
      if (mounted.current) setPending(false);
    }
    // The ticket remounts on a token switch; a late answer has no panel.
    if (!mounted.current) {
      if (error) onError?.(error);
      return;
    }
    if (error) {
      flash(error, true);
      return;
    }
    setAmount((current) => (current === submittedAmount ? "" : current));
    const verb = side === "buy" ? "Bought" : "Shorted";
    flash(`${verb} ${token.symbol}`, false);
  }

  const sideLabel = side === "buy" ? "Buy" : "Sell";
  const actionLabel = pending
    ? "Placing order…"
    : amount === ""
      ? `${sideLabel} ${token.symbol}`
      : disabledReason || `${sideLabel} ${token.symbol}`;

  const activeFill =
    side === "buy"
      ? "bg-[color-mix(in_oklch,var(--terminal-long)_20%,transparent)] text-(--terminal-long)"
      : "bg-[color-mix(in_oklch,var(--terminal-short)_20%,transparent)] text-(--terminal-short)";

  return (
    <section
      aria-label="Order"
      className="border-border flex flex-col gap-2 rounded-2xl border p-2"
    >
      <div className="flex gap-2">
        <div
          role="radiogroup"
          aria-label="Side"
          onKeyDown={(event) => {
            if (
              !(
                ["ArrowLeft", "ArrowRight", "Home", "End"] as string[]
              ).includes(event.key)
            )
              return;
            event.preventDefault();
            const next =
              event.key === "ArrowLeft" || event.key === "Home"
                ? "buy"
                : "sell";
            setSide(next);
            event.currentTarget
              .querySelector<HTMLButtonElement>(`[data-side="${next}"]`)
              ?.focus();
          }}
          className="flex flex-1 gap-2"
        >
          {(["buy", "sell"] as const).map((value) => {
            const active = side === value;
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={active}
                data-side={value}
                tabIndex={active ? 0 : -1}
                onClick={() => setSide(value)}
                className={[
                  "flex-1 rounded-lg p-2 text-base font-bold transition-[scale,color,background-color] duration-150 focus-visible:outline-2 focus-visible:outline-(--terminal-accent) active:scale-[0.97]",
                  active
                    ? activeFill
                    : "bg-card text-muted-foreground hover:bg-border",
                ].join(" ")}
              >
                {value === "buy" ? "Buy" : "Sell"}
              </button>
            );
          })}
        </div>
      </div>

      <div
        onClick={() => inputRef.current?.focus()}
        className="bg-card focus-within:border-border relative flex cursor-text items-stretch gap-px rounded-xl border border-transparent text-3xl"
      >
        <div className="flex min-w-0 flex-1 items-center gap-px p-4 pr-0">
          <span className="text-(--terminal-subtle) select-none">$</span>
          <input
            ref={inputRef}
            id={`amount-${token.id}`}
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(sanitize(e.target.value, 2))}
            placeholder="0"
            aria-label="Amount in USD"
            className="min-w-0 flex-1 bg-transparent tabular-nums outline-none placeholder:text-(--terminal-subtle)"
          />
        </div>
        <div className="flex max-w-1/2 shrink-0 flex-col items-end justify-center p-4 pl-6">
          {usd > 0 ? (
            <span className="text-muted-foreground truncate text-sm font-medium tabular-nums">
              ≈ {formatAmount(receive)} {token.symbol}
            </span>
          ) : (
            <span className="text-sm font-medium text-(--terminal-subtle) select-none">
              Enter amount
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-4 gap-2">
        {presets.map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => setAmount(String(preset))}
            disabled={!cashUnknown && preset > cash}
            className="bg-card text-foreground hover:bg-border disabled:hover:bg-card h-8 rounded-lg px-3 text-sm font-bold tabular-nums transition-[scale,background-color] duration-150 focus-visible:outline-2 focus-visible:outline-(--terminal-accent) active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50"
          >
            ${preset}
          </button>
        ))}
      </div>

      {cashUnknown ? null : (
        <div className="text-muted-foreground flex px-2 text-sm tabular-nums">
          {formatUsd(cash)}
          <span className="ml-1 text-(--terminal-subtle)">available</span>
        </div>
      )}

      <button
        type="button"
        onClick={() => void submit()}
        disabled={!!disabledReason}
        className={[
          "border-border/60 disabled:bg-card disabled:text-muted-foreground flex h-11 items-center justify-center gap-2 overflow-hidden rounded-xl border px-4 text-base font-bold transition-[scale,color,background-color] duration-150 focus-visible:outline-2 focus-visible:outline-(--terminal-accent) active:scale-[0.97] disabled:cursor-not-allowed disabled:active:scale-100",
          disabledReason
            ? ""
            : side === "buy"
              ? "text-background border-transparent bg-(--terminal-long)"
              : "text-background border-transparent bg-(--terminal-short)",
        ].join(" ")}
      >
        {pending && !reduceMotion ? (
          <Loader2 aria-hidden="true" className="size-4 animate-spin" />
        ) : null}
        {actionLabel}
      </button>

      <div className="flex items-center justify-between gap-2 px-2 py-1">
        <div className="flex items-center gap-2">
          <Tag aria-hidden="true" className="size-3 text-(--terminal-accent)" />
          <span className="text-xs font-bold text-(--terminal-accent)">
            Lowest fees: {(feeRate * 100).toFixed(2)}%
          </span>
        </div>
        <span title="Trading fee applied to order size">
          <Info
            aria-hidden="true"
            className="size-3.5 text-(--terminal-subtle)"
          />
        </span>
      </div>

      <div
        className="grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none"
        style={{ gridTemplateRows: usd > 0 ? "1fr" : "0fr" }}
      >
        <div className="min-h-0 overflow-hidden" inert={usd <= 0}>
          <div className="flex flex-col gap-1 px-2 pb-1">
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="text-muted-foreground">
                {side === "buy" ? "You receive" : "Short size"}
              </span>
              <span className="text-foreground tabular-nums">
                ≈ {formatAmount(receive)} {token.symbol}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="text-muted-foreground">Price</span>
              <span className="text-foreground tabular-nums">
                {formatUsd(price)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="text-muted-foreground">Fee</span>
              <span className="text-foreground tabular-nums">
                {formatUsd(fee)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 text-xs">
              <span
                className="text-muted-foreground"
                title="Estimate based on sample liquidity"
              >
                Price impact (est.)
              </span>
              <span className="text-foreground tabular-nums">
                {impact.toFixed(3)}%
              </span>
            </div>
          </div>
        </div>
      </div>

      <div
        className="grid transition-[grid-template-rows] duration-150 ease-out motion-reduce:transition-none"
        style={{ gridTemplateRows: status ? "1fr" : "0fr" }}
      >
        <div className="min-h-0 overflow-hidden">
          <p
            aria-live="polite"
            className={`px-2 text-xs transition-opacity duration-150 ${
              status ? "opacity-100" : "opacity-0"
            } ${statusBad ? "text-(--terminal-short)" : "text-(--terminal-long)"}`}
            style={{ transitionDuration: status ? "150ms" : "100ms" }}
          >
            {status}
          </p>
        </div>
      </div>
    </section>
  );
}
