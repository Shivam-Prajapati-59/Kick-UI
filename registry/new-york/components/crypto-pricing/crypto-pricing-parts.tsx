"use client";

import { memo, useId, useRef, type CSSProperties, type ReactNode } from "react";
import {
  AnimatePresence,
  motion,
  useInView,
  useReducedMotion,
} from "motion/react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import type {
  PricingBilling,
  PricingCoin,
  PricingPlan,
} from "./crypto-pricing";

/** Props for `BillingSwitch`. */
type BillingSwitchProps = {
  /** The chosen billing period. */
  value: PricingBilling;
  /** Largest yearly saving, shown as a small label on Yearly. */
  saving: number;
  /** Called with the period the visitor picks. */
  onChange: (value: PricingBilling) => void;
};

const PERIODS: PricingBilling[] = ["monthly", "yearly"];

/** Label content shared by the base layer and the coloured layer. */
function periodLabel(period: PricingBilling, saving: number, top: boolean) {
  return (
    <>
      {period === "monthly" ? "Monthly" : "Yearly"}
      {period === "yearly" && saving > 0 && (
        <span
          className={cn(
            "rounded-full px-[7px] py-0.5 text-xs leading-4 font-semibold",
            top
              ? "bg-primary-foreground/[0.18] text-primary-foreground"
              : "bg-foreground/[0.09] text-foreground",
          )}
        >
          {saving}% off
        </span>
      )}
    </>
  );
}

/** Billing tabs: Monthly first, then Yearly. A dark pill slides between equal halves and clips the coloured labels to the chosen half. */
export function BillingSwitch({ value, saving, onChange }: BillingSwitchProps) {
  const id = useId();
  const reduce = useReducedMotion();
  const slide = {
    duration: reduce ? 0 : 0.3,
    ease: [0.77, 0, 0.175, 1] as [number, number, number, number],
  };
  return (
    <fieldset className="bg-muted has-[:focus-visible]:outline-ring relative rounded-full text-sm font-medium shadow-[inset_0_1px_2px_rgb(0_0_0/0.06)] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2">
      <legend className="sr-only">Billing period</legend>
      <div className="grid grid-cols-2">
        {PERIODS.map((period) => (
          <label
            key={period}
            className="text-foreground/80 hover:text-foreground flex h-[46px] cursor-pointer items-center justify-center gap-[7px] px-5 whitespace-nowrap transition-colors duration-150"
          >
            <input
              type="radio"
              name={id}
              value={period}
              checked={period === value}
              onChange={() => onChange(period)}
              className="sr-only"
            />
            {periodLabel(period, saving, false)}
          </label>
        ))}
      </div>
      <motion.div
        aria-hidden="true"
        initial={false}
        animate={{
          clipPath:
            value === "monthly"
              ? "inset(4px 50% 4px 4px round 99px)"
              : "inset(4px 4px 4px 50% round 99px)",
        }}
        transition={slide}
        className="bg-primary text-primary-foreground pointer-events-none absolute inset-0 grid grid-cols-2"
      >
        {PERIODS.map((period) => (
          <span
            key={period}
            className="flex h-[46px] items-center justify-center gap-[7px] px-5 whitespace-nowrap"
          >
            {periodLabel(period, saving, true)}
          </span>
        ))}
      </motion.div>
      <motion.div
        aria-hidden="true"
        initial={false}
        animate={{
          transform:
            value === "monthly" ? "translateX(0%)" : "translateX(100%)",
        }}
        transition={slide}
        className="pointer-events-none absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full shadow-[inset_0_0_0_1px_rgb(255_255_255/0.16),inset_0_1.5px_3px_rgb(255_255_255/0.38),inset_0_-1.5px_3px_rgb(255_255_255/0.2)] dark:shadow-[inset_0_0_0_1px_rgb(255_255_255/0.6),inset_0_-3px_6px_rgb(0_0_0/0.16)]"
      />
    </fieldset>
  );
}

/** Color stops that fade out on a curve, so a glow has no visible edge. */
const FADE = [
  [100, 0],
  [82, 18],
  [55, 38],
  [28, 58],
  [10, 78],
  [0, 100],
] as const;
const glow = (color: string, strength = 1) =>
  FADE.map(
    ([mix, at]) =>
      `color-mix(in oklab, ${color} ${Math.round(mix * strength)}%, transparent) ${at}%`,
  ).join(", ");

/** Light behind the glass: strongest beside the price, where the card has no text. */
const SCENE = [
  `radial-gradient(66% 64% at 100% 60%, ${glow("var(--b1)")})`,
  `radial-gradient(48% 34% at 106% 0%, ${glow("var(--b2)", 0.8)})`,
  `radial-gradient(70% 46% at 60% 112%, ${glow("var(--b3)", 0.9)})`,
  "linear-gradient(180deg, var(--from), var(--to))",
].join(", ");
const RIBS = 12;

const WASH_PLAIN =
  "linear-gradient(200deg, color-mix(in oklab, var(--primary) 14%, var(--popover)), color-mix(in oklab, var(--primary) 5%, var(--popover)))";

/** Seconds for the new colour wash to fade in. */
const WASH_FADE = 0.8;
/** Seconds the old layer waits before hiding; past the last strip's fade in, so the card never washes out. */
const WASH_OUT = 0.9;

/** Colour wash for a featured card: ribbed glass on the panel, the plain tint under the feature list, or a soft glow behind the header. One layer per coin. Only the chosen coin's layer shows, and the new one fades in over the old one. */
const Wash = memo(function Wash({
  colors,
  on,
  look = "glass",
}: {
  colors?: [string, string, string];
  on: boolean;
  /** Glass on the panel, plain tint under the feature list, or the glow behind the header. */
  look?: "glass" | "body" | "glow";
}) {
  const [c1, c2, c3] = colors ?? [];
  const reduce = useReducedMotion();
  const background = !colors
    ? WASH_PLAIN
    : look === "body"
      ? "var(--body)"
      : look === "glow"
        ? `radial-gradient(34% 42% at 36% 56%, ${glow("var(--g1)")}), radial-gradient(34% 42% at 68% 56%, ${glow("var(--g2)")})`
        : SCENE;
  return (
    <div
      aria-hidden="true"
      style={
        {
          "--c1": c1,
          "--c2": c2,
          "--c3": c3,
          zIndex: on ? -9 : -10,
        } as CSSProperties
      }
      className={cn(
        look === "glow"
          ? "pointer-events-none absolute inset-x-0 top-0 h-[380px]"
          : "absolute inset-0",
        colors &&
          "[--b1:var(--c1)] [--b2:var(--c2)] [--b3:var(--c3)] [--body:color-mix(in_oklab,var(--c1)_12%,var(--popover))] [--from:color-mix(in_oklab,var(--c1)_34%,var(--popover))] [--to:color-mix(in_oklab,var(--c1)_22%,var(--popover))] dark:[--b1:oklch(from_var(--c1)_0.56_calc(c*1.1)_h)] dark:[--b2:oklch(from_var(--c2)_0.5_calc(c*1.05)_h)] dark:[--b3:oklch(from_var(--c3)_0.5_c_h)] dark:[--body:oklch(from_var(--m)_0.225_calc(c*0.24)_h)] dark:[--from:oklch(from_var(--m)_0.36_calc(c*0.75)_h)] dark:[--m:color-mix(in_oklab,var(--c1),var(--c3))] dark:[--to:oklch(from_var(--m)_0.3_calc(c*0.45)_h)]",
        look === "glow" &&
          colors &&
          "[--g1:color-mix(in_oklab,var(--c1)_20%,transparent)] [--g2:color-mix(in_oklab,var(--c2)_20%,transparent)] dark:[--g1:color-mix(in_oklab,var(--c1)_14%,transparent)] dark:[--g2:color-mix(in_oklab,var(--c2)_14%,transparent)]",
      )}
    >
      <motion.div
        initial={false}
        animate={{ opacity: on ? 1 : 0 }}
        transition={
          on
            ? { duration: WASH_FADE, ease: "easeInOut" }
            : { duration: 0, delay: WASH_OUT }
        }
        className="absolute inset-0"
        style={{ background }}
      />
      {look === "glass" && colors && (
        <div className="absolute inset-0 mask-[linear-gradient(90deg,transparent_30%,#000_80%)]">
          {Array.from({ length: RIBS }, (_, i) => (
            <motion.div
              key={i}
              initial={false}
              animate={{ opacity: on ? 1 : 0 }}
              transition={
                on
                  ? {
                      duration: 0.5,
                      ease: "easeInOut",
                      delay: reduce ? 0 : (RIBS - 1 - i) * 0.03,
                    }
                  : { duration: 0, delay: WASH_OUT }
              }
              className="absolute inset-y-0"
              style={{
                left: `${(i / RIBS) * 100}%`,
                width: `${100 / RIBS + 0.2}%`,
                backgroundImage: SCENE,
                backgroundSize: `${RIBS * 42}% 100%`,
                backgroundPosition: `${(i / (RIBS - 1)) * 100}% 0`,
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
});

/** Faint glass edges, drawn once above every colour layer so the lines never double during a change. */
function GlassEdges() {
  return (
    <div
      aria-hidden="true"
      style={{ backgroundSize: `${100 / RIBS}% 100%` }}
      className="absolute inset-0 -z-[8] bg-[linear-gradient(90deg,rgb(255_255_255/0.42),rgb(255_255_255/0)_42%,rgb(0_0_0/0)_62%,rgb(60_20_70/0.09))] mask-[linear-gradient(90deg,transparent_30%,#000_80%)] dark:bg-[linear-gradient(90deg,rgb(255_255_255/0.13),rgb(255_255_255/0)_42%,rgb(0_0_0/0)_62%,rgb(0_0_0/0.3))]"
    />
  );
}

/** One wash layer per coin: glass keeps every coin, the body tint and header glow skip coins without colors. */
export function CoinWash({
  coins,
  coin,
  look = "glass",
}: {
  coins: PricingCoin[];
  coin?: PricingCoin;
  look?: "glass" | "body" | "glow";
}) {
  return (
    <>
      {coins
        .filter((item) => look === "glass" || item.colors)
        .map((item) => (
          <Wash
            key={item.symbol}
            colors={item.colors}
            on={item.symbol === coin?.symbol}
            look={look}
          />
        ))}
      {look === "glass" && coin?.colors && <GlassEdges />}
    </>
  );
}

/** The three coin colors flow through the badge text, one full tile per loop, so there is no seam. It stops off screen and with reduced motion, and the colors stay. */
export function FlowText({
  coins,
  coin,
  children,
}: {
  coins: PricingCoin[];
  coin?: PricingCoin;
  children: ReactNode;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref);
  const reduce = useReducedMotion();
  const on = inView && !reduce;
  return (
    <>
      <span ref={ref} className="text-black dark:text-white">
        {children}
      </span>
      {/* On black text over a near white badge, lighten shows the color only in the letters; darken does the same for white text on a dark badge. */}
      <span
        aria-hidden="true"
        className="absolute inset-0 overflow-hidden mix-blend-lighten dark:mix-blend-darken"
      >
        <motion.span
          className="absolute inset-y-0 left-0 w-[400%]"
          initial={false}
          animate={{
            transform: on
              ? ["translateX(-50%)", "translateX(0%)"]
              : "translateX(0%)",
          }}
          transition={
            on
              ? { duration: 5, ease: "linear", repeat: Infinity }
              : { duration: 0 }
          }
        >
          {coins.map((item) =>
            item.colors ? (
              <motion.span
                key={item.symbol}
                initial={false}
                animate={{ opacity: item.symbol === coin?.symbol ? 1 : 0 }}
                transition={
                  item.symbol === coin?.symbol
                    ? { duration: WASH_FADE, ease: "easeInOut" }
                    : { duration: 0, delay: WASH_OUT }
                }
                style={
                  {
                    "--c1": item.colors[0],
                    "--c2": item.colors[1],
                    "--c3": item.colors[2],
                    backgroundImage:
                      "linear-gradient(90deg, var(--f1), var(--f2), var(--f3), var(--f1))",
                    backgroundSize: "50% 100%",
                    zIndex: item.symbol === coin?.symbol ? -9 : -10,
                  } as CSSProperties
                }
                className="absolute inset-0 [--f1:oklch(from_var(--c1)_0.5_calc(c*1.15)_h)] [--f2:oklch(from_var(--c2)_0.5_calc(c*1.15)_h)] [--f3:oklch(from_var(--c3)_0.5_calc(c*1.15)_h)] dark:[--f1:oklch(from_var(--c1)_0.82_min(c*1.15,0.13)_h)] dark:[--f2:oklch(from_var(--c2)_0.82_min(c*1.15,0.13)_h)] dark:[--f3:oklch(from_var(--c3)_0.82_min(c*1.15,0.13)_h)]"
              />
            ) : null,
          )}
        </motion.span>
      </span>
    </>
  );
}

/** One spring for the digits, the old price and "/month", so the row moves as one thing. */
export const ROLL = { type: "spring", duration: 0.5, bounce: 0 } as const;

const DIGITS = "0123456789".split("");

/** Price text whose changing digits roll like a counter, keyed by their place in the number. */
export const RollingPrice = memo(function RollingPrice({
  value,
}: {
  value: string;
}) {
  // Position from the decimal point, so units stay units when the number grows.
  const point = (value + ".").indexOf(".");
  const chars = value.split("").map((char, index) => ({
    key: index === 0 ? "$" : String(point - index),
    char,
  }));
  return (
    <span className="relative inline-flex">
      <span className="sr-only">{value}</span>
      <span aria-hidden="true" className="inline-flex select-none">
        <AnimatePresence mode="popLayout" initial={false}>
          {chars.map(({ key, char }) => (
            <motion.span
              key={key}
              layout="position"
              layoutDependency={value}
              className="relative inline-block"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.12 } }}
              transition={{ opacity: { duration: 0.2 }, layout: ROLL }}
            >
              {/\d/.test(char) ? (
                <>
                  <span className="invisible">{char}</span>
                  <span className="absolute inset-0 overflow-clip mask-[linear-gradient(transparent,#000_14%,#000_86%,transparent)]">
                    <motion.span
                      className="absolute inset-x-0 top-0 flex flex-col"
                      initial={false}
                      animate={{ y: `${Number(char) * -10}%` }}
                      transition={ROLL}
                    >
                      {DIGITS.map((digit) => (
                        <span key={digit} className="block">
                          {digit}
                        </span>
                      ))}
                    </motion.span>
                  </span>
                </>
              ) : (
                char
              )}
            </motion.span>
          ))}
        </AnimatePresence>
      </span>
    </span>
  );
});

/**
 * Replaces changed text with a short swap: the old line rises out and the new one rises in.
 * The blur is not movement, so it stays with reduced motion. MotionConfig drops the y offset.
 */
export function Swap({
  swapKey,
  block,
  children,
}: {
  swapKey: string;
  /** Lays out as a block so long text can wrap across lines. */
  block?: boolean;
  children: ReactNode;
}) {
  return (
    <span
      className={block ? "relative block" : "relative inline-flex items-center"}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={swapKey}
          className={
            block
              ? "block"
              : "inline-flex items-center gap-[7px] whitespace-nowrap"
          }
          initial={{ opacity: 0, y: 7, filter: "blur(2px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          exit={{
            opacity: 0,
            y: -7,
            filter: "blur(2px)",
            transition: { duration: 0.09 },
          }}
          transition={{ duration: 0.2 }}
        >
          {children}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/** Coin logo: the image when there is one, otherwise the coin's first letter in a circle. */
export function CoinLogo({
  coin,
  className,
}: {
  coin: { symbol: string; icon?: string };
  className: string;
}) {
  if (!coin.icon)
    return (
      <span
        aria-hidden="true"
        className={cn(
          "bg-muted grid shrink-0 place-items-center rounded-full text-[10px] font-semibold",
          className,
        )}
      >
        {coin.symbol.charAt(0)}
      </span>
    );
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={coin.icon}
      alt=""
      loading="lazy"
      className={cn("shrink-0 rounded-full", className)}
    />
  );
}

/** Focus ring shared by buttons and links. */
export const FOCUS =
  "outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/** Hover tint for plain buttons. */
export const HOVER =
  "hover:bg-[color-mix(in_oklab,var(--muted),var(--foreground)_7%)]";

/** Props for `PlanAction`. */
type PlanActionProps = {
  /** The plan the action belongs to. */
  plan: PricingPlan;
  /** True while this plan's checkout is open. */
  chosen: boolean;
  /** Called when the visitor chooses the plan. */
  onChoose: () => void;
  /** Layout classes and the plain button background. */
  className?: string;
};

/** The plan's action: a status label, a link or a button. */
export function PlanAction({
  plan,
  chosen,
  onChoose,
  className,
}: PlanActionProps) {
  const featured = Boolean(plan.featured);
  if (chosen || plan.current) {
    return (
      // Focus lands here when a paid plan becomes current and its button is gone.
      <span
        data-plan={plan.id}
        tabIndex={-1}
        className={cn(
          "grid h-[46px] place-items-center rounded-full text-sm font-semibold",
          FOCUS,
          className,
          featured
            ? "bg-popover/60 text-foreground/80"
            : "text-muted-foreground",
        )}
      >
        {chosen ? "Your plan" : "Current plan"}
      </span>
    );
  }
  const classes = cn(
    "flex h-[46px] items-center justify-center rounded-full text-sm font-semibold transition-[scale,background-color,filter] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]",
    FOCUS,
    className,
    featured
      ? "bg-primary text-primary-foreground shadow-[inset_0_1px_0_rgb(255_255_255/0.15)] hover:brightness-110"
      : HOVER,
  );
  const label = plan.action ?? `Choose ${plan.name}`;
  return plan.href ? (
    <a
      href={plan.href}
      data-plan={plan.id}
      onClick={onChoose}
      className={classes}
    >
      {label}
    </a>
  ) : (
    <button
      type="button"
      data-plan={plan.id}
      onClick={onChoose}
      className={classes}
    >
      {label}
    </button>
  );
}

/** Props for `Features`. */
type FeaturesProps = {
  /** The plan whose features are listed. */
  plan: PricingPlan;
  /** List layout and spacing classes. */
  className?: string;
  /** First colour of the chosen coin, tinting checks on a featured plan. */
  color?: string;
};

/** The plan's feature list, with a check for each line. */
export const Features = memo(function Features({
  plan,
  className,
  color,
}: FeaturesProps) {
  return (
    <ul style={{ "--c": color } as CSSProperties} className={className}>
      {plan.features.map((feature) => (
        <li key={feature} className="flex items-start gap-2.5">
          <span
            aria-hidden="true"
            className={cn(
              "grid size-5 shrink-0 place-items-center rounded-full transition-colors duration-[800ms] ease-in-out",
              plan.featured
                ? "bg-[color-mix(in_oklab,var(--c,var(--primary))_38%,var(--popover))]"
                : "bg-foreground/[0.09]",
            )}
          >
            <Check size={12} strokeWidth={3} />
          </span>
          <span className="min-w-0 text-pretty wrap-anywhere">{feature}</span>
        </li>
      ))}
    </ul>
  );
});
