"use client";
// The printed receipt shown after a payment.

import { useState, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  shortId,
  type CheckoutLine,
  type CheckoutReceipt,
} from "./crypto-checkout-utils";

// Nothing to subscribe to. The server and first render get false, so the date only appears in the browser, in the visitor's time zone.
const subscribe = () => () => {};

/**
 * A fake barcode. The ID is hashed into a seed, and the seed draws 64 bar widths,
 * so the same ID always draws the same bars. It is decoration, not a scannable code.
 */
function Barcode({ id }: { id: string }) {
  // Hash the ID into a seed (FNV-1a).
  let seed = 2166136261;
  for (const char of id) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619);
  const widths: number[] = [];
  // Draw 64 widths from the seed, each 1 to 4 units.
  for (let i = 0; i < 64; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    widths.push((seed >>> 30) + 1);
  }
  const total = widths.reduce((sum, width) => sum + width, 0);
  let x = 0;
  const bars = widths.map((width, index) => {
    const bar = index % 2 === 0 && (
      <rect key={index} x={x} width={width} height="34" />
    );
    x += width;
    return bar;
  });
  return (
    <svg
      className="mt-[13px] h-[34px] w-full"
      viewBox={`0 0 ${total} 34`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {bars}
    </svg>
  );
}

/** Prices stay whole; only a value wider than 65% of the row wraps, at words. */
function Line({
  label,
  value,
  total = false,
}: {
  label: string;
  value: ReactNode;
  total?: boolean;
}) {
  return (
    <div
      className={`flex flex-wrap justify-between gap-x-3 ${total ? "text-base font-medium" : ""}`}
    >
      <span className="min-w-0 flex-[1_1_5rem] break-words">{label}</span>
      <span className="ml-auto max-w-full text-right break-words tabular-nums">
        {value}
      </span>
    </div>
  );
}

/** The receipt. The paper slides down in steps, like a printer feeding it out. */
export function Receipt({
  title,
  total,
  receipt,
  details,
}: {
  title: string;
  total: string;
  receipt: CheckoutReceipt;
  details: CheckoutLine[];
}) {
  // The fallback time is taken once, at mount. receipt.date is read on every render.
  const [now] = useState(() => new Date());
  const shown = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const date = receipt.date ?? now;
  const reduced = useReducedMotion();
  const lines = receipt.lines ?? [{ label: title, value: total }];

  return (
    <div className="relative overflow-hidden px-[10px] pb-[18px] font-mono text-[13px] leading-[1.5] text-[#29252c]">
      <motion.div
        initial={reduced ? { opacity: 0 } : { y: "-102%" }}
        animate={
          reduced
            ? { opacity: 1 }
            : {
                // Each repeated height is a pause, so the paper moves in steps.
                y: [
                  "-102%",
                  "-88%",
                  "-88%",
                  "-71%",
                  "-71%",
                  "-52%",
                  "-52%",
                  "-32%",
                  "-32%",
                  "-14%",
                  "-14%",
                  "1.2%",
                  "0%",
                ],
              }
        }
        transition={
          reduced
            ? { duration: 0.2 }
            : {
                duration: 1.9,
                delay: 0.5,
                ease: "linear",
                times: [
                  0, 0.09, 0.13, 0.23, 0.27, 0.38, 0.43, 0.56, 0.6, 0.74, 0.79,
                  0.95, 1,
                ],
              }
        }
        className="[filter:drop-shadow(0_5px_7px_#0003)]"
      >
        <div className="relative bg-white [background-image:linear-gradient(#0000002e,#0000_9px)] px-[18px] pt-5 pb-6 [-webkit-mask:conic-gradient(from_-45deg_at_bottom,#0000,#000_1deg_89deg,#0000_90deg)_50%/12px_100%] [mask:conic-gradient(from_-45deg_at_bottom,#0000,#000_1deg_89deg,#0000_90deg)_50%/12px_100%]">
          <h3 className="m-0 text-center text-base leading-[1.3] font-semibold">
            {title}
          </h3>
          <p className="m-0 text-center text-[#716d74]">
            {shown
              ? date.toLocaleString(undefined, {
                  dateStyle: "medium",
                  timeStyle: "short",
                })
              : "\u00a0"}
          </p>
          <hr className="my-[11px] border-0 border-t-[1.5px] border-dashed border-[#b5b1b7]" />
          <div className="space-y-0.5">
            {lines.map((line, index) => (
              <Line key={`${line.label}-${index}`} {...line} />
            ))}
          </div>
          <hr className="my-[11px] border-0 border-t-[1.5px] border-dashed border-[#b5b1b7]" />
          <Line label="Total" value={total} total />
          <div className="mt-2 space-y-0.5">
            {details.map((line, index) => (
              <Line key={`${line.label}-${index}`} {...line} />
            ))}
            <Line
              label="Payment ID"
              value={
                receipt.url ? (
                  <a
                    className="focus-visible:ring-ring underline-offset-2 hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:outline-none"
                    href={receipt.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={receipt.id}
                  >
                    {shortId(receipt.id)}
                  </a>
                ) : (
                  <span title={receipt.id}>{shortId(receipt.id)}</span>
                )
              }
            />
          </div>
          <Barcode id={receipt.id} />
        </div>
      </motion.div>
    </div>
  );
}
