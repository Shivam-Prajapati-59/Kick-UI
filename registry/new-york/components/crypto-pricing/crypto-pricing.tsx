"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { ReactNode, Ref } from "react";
import {
  AnimatePresence,
  motion,
  MotionConfig,
  useInView,
  useReducedMotion,
} from "motion/react";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  BillingSwitch,
  CoinLogo,
  CoinWash,
  FOCUS,
  Features,
  FlowText,
  HOVER,
  PlanAction,
  ROLL,
  RollingPrice,
  Swap,
} from "./crypto-pricing-parts";

/** Billing period: one payment for a year, or one month at a time. */
export type PricingBilling = "monthly" | "yearly";
/** A pricing plan: a card, or a wide row without a monthly price. */
export type PricingPlan = {
  /** Stable plan ID, used to remember the open plan. */
  id: string;
  /** Plan name, like "Pro". */
  name: string;
  /** Short line under the name. */
  description?: string;
  /** US dollars per month. 0 makes the plan free. Leave it out for a plan without a fixed price: it shows as a wide row under the cards. */
  monthly?: number;
  /** US dollars per month when billed yearly. Without it, the monthly price is used. */
  yearly?: number;
  /** Feature lines, in order. */
  features: string[];
  /** Heading over the features, like "Everything in Starter, plus:". */
  heading?: string;
  /** Line under the price of a free plan, like "No card needed". */
  note?: string;
  /** Button text. @default "Choose {name}" */
  action?: string;
  /** Small label at the top right, like "Most popular". */
  badge?: string;
  /** Gives the card the colour wash and the primary button. Use one. */
  featured?: boolean;
  /** Makes the button a link, for a signup or contact page. The checkout does not open for this plan. */
  href?: string;
  /** Marks the plan the visitor already has. Its button becomes a "Current plan" label. */
  current?: boolean;
};
/** A coin the prices are shown in. */
export type PricingCoin = {
  /** Ticker shown on the coin line, like "USDC". */
  symbol: string;
  /** Logo URL. Without one, the first letter shows. */
  icon?: string;
  /** US dollars for one coin. 1 for a dollar stablecoin. */
  rate: number;
  /** Three colours for the featured card: they shine through ribbed glass on the panel, glow softly behind the header, and tint the rest of the card. Without them, the primary colour is used, much fainter. */
  colors?: [string, string, string];
};
/** What the visitor chose, passed to `onSelect` and `renderCheckout`. */
export type PricingSelection = {
  /** The plan the visitor chose. */
  plan: PricingPlan;
  /** "yearly" when charged for a year, otherwise "monthly". */
  billing: PricingBilling;
  /** The coin showing in the section. */
  coin?: PricingCoin;
  /** US dollars due now: a full year when billed yearly. */
  total: number;
  /** Changes the section's coin and stops the line on it, so a checkout can keep it in step. */
  setCoin: (symbol: string) => void;
};
/** Props for `CryptoPricing`. */
export type CryptoPricingProps = {
  /** Heading text. @default "Choose your plan" */
  title?: string;
  /** Line under the heading. */
  description?: string;
  /** Plans, in order. Plans without a monthly price show as wide rows under the cards. */
  plans: PricingPlan[];
  /** Coins the prices are shown in. With two or more, the coin line turns through them. Leave out to show dollars only. */
  coins?: PricingCoin[];
  /** Billing period at first. @default "yearly" */
  defaultBilling?: PricingBilling;
  /** Coin shown first. @default the first coin */
  defaultCoin?: string;
  /** Called whenever a visitor chooses a plan, free plans too. */
  onSelect?: (selection: PricingSelection) => void;
  /** Builds the checkout for a paid plan. It opens beside the cards. Plans with `href` never open it. Without it, only `onSelect` runs. */
  renderCheckout?: (selection: PricingSelection) => ReactNode;
  /** Set while a payment runs. Disables All plans so the checkout cannot close midway. @default false */
  busy?: boolean;
  /** Small text under the cards on the left, for each billing period. */
  notes?: Partial<Record<PricingBilling, string>>;
  /** Small text under the cards on the right. */
  footnote?: string;
  /** Extra classes for the section. */
  className?: string;
};

/** Rounds to whole cents, so a yearly total never carries a long fraction. */
const cents = (value: number) => Math.round(value * 100) / 100;

/** "$40" for whole dollars, "$9.50" when there are cents. */
function money(value: number) {
  const amount = cents(value);
  return `$${amount.toLocaleString("en-US", {
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
  })}`;
}

const SURFACE =
  "bg-[color-mix(in_oklab,var(--foreground)_6%,var(--popover))] dark:bg-muted";

/** How long each coin stays on the coin line before the next one. */
const TURN_MS = 2000;

/** Whether a plan is billed yearly on this period. A plan without a yearly price stays monthly. */
function isYearly(plan: PricingPlan, billing: PricingBilling) {
  return billing === "yearly" && plan.yearly != null;
}

/** The monthly price, the amount due now, the yearly saving and whether it is billed yearly. */
function priceOf(plan: PricingPlan, billing: PricingBilling) {
  const yearly = isYearly(plan, billing);
  const monthly = (yearly ? plan.yearly! : plan.monthly) ?? 0;
  const total = cents(yearly ? monthly * 12 : monthly);
  const saved = yearly ? cents((plan.monthly ?? 0) * 12 - total) : 0;
  return { monthly, total, saved, yearly };
}

/** Coin amount for a dollar total: two decimals for a dollar coin, three significant digits otherwise. */
function coinAmount(total: number, coin: PricingCoin) {
  const options: Intl.NumberFormatOptions =
    coin.rate === 1
      ? { maximumFractionDigits: 2 }
      : { maximumSignificantDigits: 3 };
  return new Intl.NumberFormat("en-US", options).format(total / coin.rate);
}

/** Whether a coin has a usable dollar rate. */
function hasRate(coin: PricingCoin) {
  return Number.isFinite(coin.rate) && coin.rate > 0;
}

/** Coin estimate for a paid plan, like "≈ 0.136 ETH a year". Empty without a coin, price or usable rate. */
function coinLine(
  plan: PricingPlan,
  billing: PricingBilling,
  coin?: PricingCoin,
) {
  if (!coin || plan.monthly == null || plan.monthly <= 0) return "";
  if (!hasRate(coin)) return "";
  const { total, yearly } = priceOf(plan, billing);
  return `${coin.rate === 1 ? "" : "\u2248 "}${coinAmount(total, coin)} ${coin.symbol} a ${yearly ? "year" : "month"}`;
}

/** Renders the section: centered header with the billing tab, the plan cards or rows and the optional checkout beside the chosen card. */
export function CryptoPricing({
  title = "Choose your plan",
  description,
  plans,
  coins = [],
  defaultBilling = "yearly",
  defaultCoin,
  onSelect,
  renderCheckout,
  busy = false,
  notes,
  footnote,
  className,
}: CryptoPricingProps) {
  const id = useId();
  const rootRef = useRef<HTMLElement>(null);
  const inView = useInView(rootRef);
  const reduce = useReducedMotion();
  const allPlansRef = useRef<HTMLButtonElement>(null);
  const shownId = useRef<string | null>(null);
  const [billing, setBilling] = useState<PricingBilling>(defaultBilling);
  const [symbol, setSymbol] = useState(defaultCoin ?? coins[0]?.symbol ?? "");
  const [openId, setOpenId] = useState<string | null>(null);
  const [picked, setPicked] = useState(false);
  const [held, setHeld] = useState(false);
  const coin = coins.find((item) => item.symbol === symbol) ?? coins[0];
  // The open plan. It is dropped when renderCheckout goes away or the plan leaves the list.
  const active = renderCheckout
    ? plans.find((plan) => plan.id === openId)
    : undefined;
  const activeId = active?.id ?? null;

  const usable = coins.filter(hasRate);
  const at = usable.findIndex((item) => item.symbol === coin?.symbol);
  // A plain string, so live rate updates that pass a new coins array do not restart the timer.
  const nextSymbol =
    usable[(at + 1) % usable.length]?.symbol ?? coin?.symbol ?? "";
  const resting = active || picked || held || !inView || reduce;
  const turning = coin != null && nextSymbol !== coin.symbol && !resting;
  const saving = Math.round(
    Math.max(
      0,
      ...plans.map((plan) => {
        const monthly = plan.monthly ?? 0;
        return plan.yearly != null && monthly > 0
          ? (1 - plan.yearly / monthly) * 100
          : 0;
      }),
    ),
  );
  const hasYearly = plans.some((plan) => plan.yearly != null);
  const priced = plans.filter((plan) => plan.monthly != null);
  const rows = plans.filter((plan) => plan.monthly == null);
  const columns = active
    ? "@min-[672px]:grid-cols-3"
    : priced.length === 1
      ? "@min-[672px]:mx-auto @min-[672px]:w-full @min-[672px]:max-w-[440px]"
      : priced.length === 2
        ? "@min-[672px]:grid-cols-2"
        : priced.length === 4
          ? "@min-[672px]:grid-cols-2 @min-[1024px]:grid-cols-4"
          : "@min-[672px]:grid-cols-3";

  // The billing tab announces itself; this announces the prices when the period changes only.
  const spoken = active
    ? ""
    : plans
        .filter((plan) => (plan.monthly ?? 0) > 0)
        .map((plan) => {
          const price = priceOf(plan, billing);
          const month = `${plan.name} ${money(price.monthly)} a month`;
          return price.yearly
            ? `${month}, ${money(price.total)} a year`
            : month;
        })
        .join(". ");

  // Builds the selection for a plan at the current billing period and coin.
  function selectionFor(plan: PricingPlan): PricingSelection {
    return {
      plan,
      billing: isYearly(plan, billing) ? "yearly" : "monthly",
      coin,
      total: priceOf(plan, billing).total,
      setCoin: (next) => {
        setSymbol(next);
        setPicked(true);
      },
    };
  }

  // Runs on each plan action: reports the choice and opens the checkout for a paid plan.
  function choose(plan: PricingPlan) {
    onSelect?.(selectionFor(plan));
    if ((plan.monthly ?? 0) > 0 && !plan.href && renderCheckout) {
      setHeld(false);
      setOpenId(plan.id);
    }
  }

  // Rests on a picked, pointed at or keyboard-focused coin, off screen, during checkout and with reduced motion, so prices stay still while they are read or chosen. nextSymbol resets the timer after each turn or click.
  useEffect(() => {
    if (!turning) return;
    const timer = setInterval(() => {
      if (!document.hidden) setSymbol(nextSymbol);
    }, TURN_MS);
    return () => clearInterval(timer);
  }, [turning, nextSymbol]);

  // Moves focus into the checkout when it opens, and back to its plan when it closes. Does nothing on first render.
  useEffect(() => {
    if (activeId) allPlansRef.current?.focus();
    else if (shownId.current)
      rootRef.current
        ?.querySelector<HTMLElement>(
          `[data-plan="${CSS.escape(shownId.current)}"]`,
        )
        ?.focus();
    shownId.current = activeId;
  }, [activeId]);

  return (
    <section
      ref={rootRef}
      aria-labelledby={`${id}-title`}
      className={cn("@container/pricing relative isolate w-full", className)}
    >
      <MotionConfig reducedMotion="user">
        {plans.some((plan) => plan.featured) && (
          <CoinWash coins={coins} coin={coin} look="glow" />
        )}
        <div className="mb-9 flex flex-col items-center text-center">
          <h2
            id={`${id}-title`}
            className="text-[32px] leading-[38px] font-semibold tracking-[-0.045em] text-balance @min-[672px]:text-[44px] @min-[672px]:leading-[50px]"
          >
            {title}
          </h2>
          {description && (
            <p className="text-muted-foreground mt-2.5 text-base leading-6 text-balance @min-[672px]:mt-3 @min-[672px]:text-[17px] @min-[672px]:leading-[26px]">
              {description}
            </p>
          )}
          {(active || hasYearly) && (
            <div className="mt-6">
              {active ? (
                <button
                  ref={allPlansRef}
                  type="button"
                  disabled={busy}
                  onClick={() => setOpenId(null)}
                  className={cn(
                    "bg-muted flex h-[46px] items-center gap-2 rounded-full px-5 text-sm font-medium transition-[scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97] disabled:opacity-50",
                    HOVER,
                    FOCUS,
                  )}
                >
                  <ArrowLeft size={17} />
                  All plans
                </button>
              ) : (
                <BillingSwitch
                  value={billing}
                  saving={saving}
                  onChange={setBilling}
                />
              )}
            </div>
          )}
        </div>
        <p role="status" className="sr-only">
          {spoken}
        </p>
        <div
          className={cn(
            "relative grid grid-cols-1 items-stretch gap-3",
            columns,
          )}
        >
          <AnimatePresence mode="popLayout" initial={false}>
            {priced.map(
              (plan) =>
                (!active || plan.id === active.id) && (
                  <PlanCard
                    key={plan.id}
                    plan={plan}
                    billing={billing}
                    coins={coins}
                    coin={coin}
                    chosen={plan.id === activeId}
                    onChoose={() => choose(plan)}
                    onNextCoin={() => setSymbol(nextSymbol)}
                    onHold={setHeld}
                  />
                ),
            )}
            {rows.map(
              (plan) =>
                !active && (
                  <PlanRow
                    key={plan.id}
                    plan={plan}
                    onChoose={() => choose(plan)}
                  />
                ),
            )}
            {active && renderCheckout && (
              <motion.div
                key={`checkout-${active.id}`}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 12, transition: { duration: 0.14 } }}
                transition={{
                  duration: 0.34,
                  ease: [0.23, 1, 0.32, 1],
                  delay: 0.18,
                }}
                className={cn(
                  SURFACE,
                  "flex flex-col items-center justify-center rounded-[28px] p-6 [--card:var(--popover)] @max-[671px]:bg-transparent @max-[671px]:p-0 @min-[672px]:col-span-2",
                )}
              >
                {renderCheckout(selectionFor(active))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </MotionConfig>
      {(notes?.[billing] || footnote) && (
        <div className="text-muted-foreground mx-1 mt-[18px] flex justify-between gap-4 text-sm @max-[671px]:flex-col @max-[671px]:gap-0.5">
          <p>{notes?.[billing]}</p>
          <p>{footnote}</p>
        </div>
      )}
    </section>
  );
}

/** Props for `PlanCard`. `ref` is forwarded to the card root so `AnimatePresence` can measure it. */
type PlanCardProps = {
  /** Card root element, used by `AnimatePresence`. */
  ref?: Ref<HTMLElement>;
  /** The plan shown. */
  plan: PricingPlan;
  /** Billing period from the section. */
  billing: PricingBilling;
  /** All coins, so the wash can crossfade between them. */
  coins: PricingCoin[];
  /** The coin prices are shown in. */
  coin?: PricingCoin;
  /** True for the card whose checkout is open. */
  chosen: boolean;
  /** Called when the visitor presses the card's button. */
  onChoose: () => void;
  /** Called when the visitor presses the coin line to move to the next coin. */
  onNextCoin: () => void;
  /** Called when the coin line is pointed at or focused, so the turning pauses. */
  onHold: (held: boolean) => void;
};

/** One plan card: an inset panel with the name, badge, price, coin line and action, and the heading and feature list below it. Runs on every render. */
function PlanCard({
  ref,
  plan,
  billing,
  coins,
  coin,
  chosen,
  onChoose,
  onNextCoin,
  onHold,
}: PlanCardProps) {
  const { monthly, total, saved, yearly } = priceOf(plan, billing);
  const featured = Boolean(plan.featured);
  const muted = featured ? "text-foreground/95" : "text-muted-foreground";
  const line = coinLine(plan, billing, coin);
  const lines = coins
    .filter(hasRate)
    .map((item) => coinLine(plan, billing, item))
    .filter(Boolean);
  const coinSwap = (
    <Swap swapKey={`${coin?.symbol ?? ""}|${line}`}>
      {line && coin && <CoinLogo coin={coin} className="size-[18px]" />}
      {line}
    </Swap>
  );
  return (
    <motion.article
      ref={ref}
      layout="position"
      layoutDependency={chosen}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.14 } }}
      transition={{
        opacity: { duration: 0.24 },
        layout: { type: "spring", duration: 0.42, bounce: 0 },
      }}
      // Subgrid lines up the panels across a row of cards.
      className={cn(
        SURFACE,
        "relative isolate flex flex-col overflow-hidden rounded-[28px] p-1.5",
        !chosen &&
          "@min-[672px]:row-span-2 @min-[672px]:grid @min-[672px]:grid-rows-subgrid @min-[672px]:gap-0",
      )}
    >
      {featured && <CoinWash coins={coins} coin={coin} look="body" />}
      <div
        className={cn(
          "@container/card relative isolate flex flex-col overflow-hidden rounded-[22px] p-3 @max-[671px]/pricing:p-4 @min-[900px]/pricing:p-4",
          !featured && "bg-popover",
        )}
      >
        {featured && <CoinWash coins={coins} coin={coin} />}
        <div className="flex min-h-7 items-start justify-between gap-2">
          <h3 className="min-w-0 text-lg leading-7 font-semibold tracking-[-0.025em]">
            {plan.name}
          </h3>
          {plan.badge && (
            <span className="bg-popover relative isolate shrink-0 overflow-hidden rounded-full px-[11px] py-[5px] text-[13px] leading-[18px] font-medium">
              {featured && coin?.colors ? (
                <FlowText coins={coins} coin={coin}>
                  {plan.badge}
                </FlowText>
              ) : (
                plan.badge
              )}
            </span>
          )}
        </div>
        <p
          className={cn(
            "mt-0.5 min-h-10 flex-1 text-sm leading-5 text-pretty",
            muted,
          )}
        >
          {plan.description}
        </p>
        <p className="relative mt-5 flex flex-wrap items-baseline gap-x-1.5 text-[40px] leading-[46px] font-semibold tracking-[-0.045em] tabular-nums @min-[300px]/card:gap-x-2 @min-[300px]/card:text-5xl @min-[300px]/card:leading-[52px]">
          <RollingPrice value={money(monthly)} />
          <AnimatePresence mode="popLayout" initial={false}>
            {/* Waits until "/month" has made room. */}
            {saved > 0 && (
              <motion.s
                key="was"
                layout="position"
                layoutDependency={billing}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -8, transition: { duration: 0.1 } }}
                transition={{
                  ...ROLL,
                  opacity: { duration: 0.2, delay: 0.16 },
                }}
                className={cn(
                  "text-lg font-medium tracking-[-0.02em] @min-[300px]/card:text-xl",
                  featured ? "text-foreground/80" : "text-foreground/55",
                )}
              >
                <span className="sr-only">Was </span>
                {money(plan.monthly ?? 0)}
              </motion.s>
            )}
          </AnimatePresence>
          <motion.span
            layout="position"
            layoutDependency={billing}
            transition={{ layout: ROLL }}
            className={cn("text-sm font-normal tracking-normal", muted)}
          >
            /month
          </motion.span>
        </p>
        <p className={cn("mt-1 min-h-5 text-sm leading-5", muted)}>
          {plan.monthly === 0 ? (
            plan.note
          ) : (
            <Swap swapKey={billing} block>
              {yearly ? (
                <>
                  {money(total)} a year
                  {saved > 0 && (
                    <>
                      {", "}
                      <span className="text-foreground font-medium">
                        save {money(saved)}
                      </span>
                    </>
                  )}
                </>
              ) : (
                "Billed monthly"
              )}
            </Swap>
          )}
        </p>
        {coins.length > 0 && (
          <p
            className={cn(
              "mt-0.5 flex h-6 items-center text-[15px] leading-6 font-medium whitespace-nowrap tabular-nums",
              !line && "@max-[671px]/pricing:hidden",
            )}
          >
            {coins.length > 1 && line ? (
              <>
                <button
                  type="button"
                  aria-label={`Show ${plan.name} in the next coin`}
                  onClick={onNextCoin}
                  onPointerEnter={(event) => {
                    if (event.pointerType === "mouse") onHold(true);
                  }}
                  onPointerLeave={(event) =>
                    onHold(event.currentTarget.matches(":focus-visible"))
                  }
                  onFocus={(event) => {
                    if (event.currentTarget.matches(":focus-visible"))
                      onHold(true);
                  }}
                  onBlur={() => onHold(false)}
                  className={cn(
                    "flex h-6 cursor-pointer items-center rounded-md",
                    FOCUS,
                  )}
                >
                  {coinSwap}
                </button>
                <span className="sr-only">{lines.join(", ")}</span>
              </>
            ) : (
              coinSwap
            )}
          </p>
        )}
        <PlanAction
          plan={plan}
          chosen={chosen}
          onChoose={onChoose}
          className="bg-muted mt-5 w-full"
        />
      </div>
      <div className={cn(chosen && "@max-[671px]/pricing:hidden")}>
        {plan.heading && (
          <p className="px-3 pt-4 text-sm leading-5 font-semibold @max-[671px]/pricing:px-4 @max-[671px]/pricing:pt-[18px] @max-[671px]/pricing:text-[15px] @min-[900px]/pricing:px-4 @min-[900px]/pricing:pt-[18px] @min-[900px]/pricing:text-[15px]">
            {plan.heading}
          </p>
        )}
        <Features
          plan={plan}
          color={featured ? coin?.colors?.[0] : undefined}
          className="grid content-start gap-[11px] px-3 pt-3 pb-4 text-sm leading-5 @max-[671px]/pricing:px-4 @max-[671px]/pricing:pt-3.5 @max-[671px]/pricing:pb-[18px] @max-[671px]/pricing:text-[15px] @min-[900px]/pricing:px-4 @min-[900px]/pricing:pt-3.5 @min-[900px]/pricing:pb-[18px] @min-[900px]/pricing:text-[15px]"
        />
      </div>
    </motion.article>
  );
}

/** Props for `PlanRow`. `ref` is forwarded to the row root so `AnimatePresence` can measure it. */
type PlanRowProps = {
  /** Row root element, used by `AnimatePresence`. */
  ref?: Ref<HTMLElement>;
  /** The plan shown. */
  plan: PricingPlan;
  /** Called when the visitor chooses the plan. */
  onChoose: () => void;
};

/** One wide row for a plan without a monthly price: name, description, features and action. */
function PlanRow({ ref, plan, onChoose }: PlanRowProps) {
  return (
    <motion.article
      ref={ref}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.14 } }}
      transition={{ opacity: { duration: 0.24 } }}
      className={cn(
        SURFACE,
        "col-span-full flex flex-wrap items-center gap-x-6 gap-y-4 rounded-[28px] py-4 pr-4 pl-[22px] @max-[671px]:flex-col @max-[671px]:items-stretch @max-[671px]:p-[18px] @min-[1024px]:flex-nowrap",
      )}
    >
      <div className="@min-[672px]:min-w-[220px] @min-[672px]:flex-1">
        <h3 className="min-w-0 text-lg leading-7 font-semibold tracking-[-0.025em]">
          {plan.name}
        </h3>
        <p className="text-muted-foreground text-sm leading-5">
          {plan.description}
        </p>
      </div>
      <Features
        plan={plan}
        className="flex flex-wrap gap-x-5 gap-y-2.5 text-sm leading-5 @max-[671px]:flex-col @min-[672px]:@max-[1023px]:order-last @min-[672px]:@max-[1023px]:w-full"
      />
      <PlanAction
        plan={plan}
        chosen={false}
        onChoose={onChoose}
        className="bg-popover shrink-0 px-6 whitespace-nowrap"
      />
    </motion.article>
  );
}
