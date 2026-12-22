"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  AnimatePresence,
  LayoutGroup,
  MotionConfig,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
} from "motion/react";
import {
  ArrowLeftRight,
  CheckCircle2,
  ExternalLink,
  Hourglass,
  Loader2,
  PenLine,
  Wallet,
  X,
  XCircle,
} from "lucide-react";
import { toast as sonner } from "sonner";
import { cn } from "@/lib/utils";
import {
  dismissToast,
  getTxToastHandle,
  hydrateTxToasts,
  setExpandedToast,
  useTxStore,
  type TxFailure,
  type TxStatus,
  type TxStep,
  type TxToastData,
  type TxToastHandle,
} from "./transaction-toast-store";

const spring = {
  type: "spring" as const,
  duration: 0.5,
  bounce: 0,
};

const reveal = (delay: number) => ({
  initial: { opacity: 0, y: 4 },
  animate: { opacity: 1, y: 0 },
  transition: { ...spring, delay: delay },
});

const statusTint: Record<TxStatus, string> = {
  signing: "bg-blue-500/15 text-blue-600 dark:text-blue-400",
  pending: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
  success: "bg-green-500/15 text-green-600 dark:text-green-400",
  failed: "bg-red-500/15 text-red-600 dark:text-red-400",
};

const statusLabel: Record<TxStatus, string> = {
  signing: "Signing",
  pending: "Pending",
  success: "Complete",
  failed: "Failed",
};

function barTint(status: TxStatus) {
  if (status === "success") return "bg-green-500";
  if (status === "failed") return "bg-red-500";
  if (status === "signing") return "bg-blue-500";
  return "bg-amber-500";
}

function shortHash(hash: string) {
  return hash.length > 12 ? `${hash.slice(0, 6)}…${hash.slice(-4)}` : hash;
}

function formatDuration(ms: number) {
  return `${(ms / 1000).toFixed(1)}s`;
}

function Bar({
  percent,
  status,
  className,
  layoutId,
}: {
  percent: number;
  status: TxStatus;
  className?: string;
  layoutId?: string;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.span
      layoutId={layoutId}
      style={{ borderRadius: 999 }}
      className={cn("bg-muted block h-2 overflow-hidden", className)}
    >
      <motion.span
        initial={false}
        animate={{ width: `${percent}%` }}
        transition={reduce ? { duration: 0 } : undefined}
        className={cn("block h-full rounded-full", barTint(status))}
      />
    </motion.span>
  );
}

function AnimatedPercent({
  value,
  layoutId,
  className,
}: {
  value: number;
  layoutId?: string;
  className?: string;
}) {
  const [display, setDisplay] = useState(value);
  const previous = useRef(value);
  const reduce = useReducedMotion();

  useEffect(() => {
    const controls = animate(previous.current, value, {
      duration: 0.4,
      ease: "easeOut",
      onUpdate: (latest) => {
        previous.current = latest;
        setDisplay(latest);
      },
      onComplete: () => {
        previous.current = value;
      },
    });
    return () => controls.stop();
  }, [value]);

  return (
    <motion.span
      layoutId={layoutId}
      aria-hidden
      className={cn("tabular-nums", className)}
    >
      {Math.round(reduce ? value : display)}%
    </motion.span>
  );
}

type Chain = NonNullable<TxToastData["chains"]>[number];

function ChainDot({ chain }: { chain: Chain }) {
  return (
    <span
      style={{ backgroundColor: chain.color }}
      className="border-card grid size-5 shrink-0 place-items-center overflow-hidden rounded-full border-2 text-[9px] font-semibold text-white"
      aria-hidden
    >
      {chain.icon ? (
        // Plain img: any logo host works without images.remotePatterns.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={chain.icon} alt="" className="size-full object-cover" />
      ) : (
        chain.name.slice(0, 1)
      )}
    </span>
  );
}

// The pill, its icon and its name are each shared between the collapsed stack
// and the expanded chip, so all three fly together from their exact boxes and
// the pill's edge clips the name in or out.
function ChainPill({
  chain,
  open,
  live = true,
}: {
  chain: Chain;
  open: boolean;
  live?: boolean;
}) {
  const id = live ? `chain-${chain.name}` : undefined;
  return (
    <motion.span
      layoutId={id}
      style={{ borderRadius: 999 }}
      className={cn(
        "relative flex shrink-0 items-center overflow-hidden",
        open && "py-0.5 pl-0.5",
        !live && "invisible",
      )}
    >
      <motion.span
        aria-hidden
        layout
        initial={{ opacity: open ? 0 : 1 }}
        animate={{ opacity: open ? 1 : 0 }}
        style={{ borderRadius: 999 }}
        className="bg-foreground/[0.06] absolute inset-0"
      />
      <motion.span layoutId={id && `${id}-icon`} className="relative">
        <ChainDot chain={chain} />
      </motion.span>
      <motion.span
        layoutId={id && `${id}-name`}
        initial={{ opacity: open ? 0 : 1 }}
        animate={{ opacity: open ? 1 : 0 }}
        // Leaving names fade before they cross the collapsed row's text.
        transition={{
          layout: spring,
          opacity: { duration: open ? 0.3 : 0.12, ease: "easeOut" },
        }}
        aria-hidden={!open}
        className={cn(
          "relative text-sm whitespace-nowrap",
          // Collapsed it keeps its real width (no stretching mid-flight) but
          // leaves the flow, so the pill shrinks to the icon.
          open ? "pr-2.5 pl-1.5" : "absolute left-5 pl-1.5",
        )}
      >
        {chain.name}
      </motion.span>
    </motion.span>
  );
}

function StatusIcon({
  status,
  className,
}: {
  status: TxStatus;
  className?: string;
}) {
  if (status === "success") return <CheckCircle2 className={className} />;
  if (status === "failed") return <XCircle className={className} />;
  if (status === "signing") return <PenLine className={className} />;
  return <Hourglass className={className} />;
}

// A check that draws itself left to right when `draw` is set.
function CheckMark({ draw, className }: { draw: boolean; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={3.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <motion.path
        d="M5 12.5l4.5 4.5L19 7.5"
        initial={draw ? { pathLength: 0 } : false}
        animate={{ pathLength: 1 }}
        transition={{
          duration: 0.32,
          ease: "easeOut",
          delay: 0.1,
        }}
      />
    </svg>
  );
}

// Filled circle that pops in, draws its check and sends out one soft ring.
function DoneBadge({ draw, className }: { draw: boolean; className: string }) {
  return (
    <motion.span
      initial={draw ? { scale: 0.5 } : false}
      animate={{ scale: 1 }}
      transition={{ type: "spring", duration: 0.45, bounce: 0.3 }}
      className={cn(
        "relative grid shrink-0 place-items-center rounded-full",
        className,
      )}
    >
      {draw ? (
        <motion.span
          aria-hidden
          initial={{ scale: 1, opacity: 0.35 }}
          animate={{ scale: 2, opacity: 0 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="absolute inset-0 rounded-full bg-current"
        />
      ) : null}
      <CheckMark draw={draw} className="size-3" />
    </motion.span>
  );
}

// Text with a light sweeping across it while a step is in flight.
function Shimmer({ children }: { children: string }) {
  const reduce = useReducedMotion();
  if (reduce) return <>{children}</>;
  return (
    <motion.span
      initial={{ backgroundPosition: "100% 0" }}
      animate={{ backgroundPosition: "-100% 0" }}
      transition={{ duration: 1.8, ease: "linear", repeat: Infinity }}
      style={{
        backgroundImage:
          "linear-gradient(90deg, var(--foreground) 35%, var(--muted-foreground) 50%, var(--foreground) 65%)",
        backgroundSize: "200% 100%",
        backgroundClip: "text",
        WebkitBackgroundClip: "text",
        color: "transparent",
      }}
    >
      {children}
    </motion.span>
  );
}

function StepIcon({ step, draw }: { step: TxStep; draw: boolean }) {
  if (step.status === "done") {
    return (
      <DoneBadge
        draw={draw}
        className="bg-foreground/80 text-background size-[18px]"
      />
    );
  }
  if (step.status === "failed") {
    return (
      <motion.span
        initial={{ scale: 0.5 }}
        animate={{ scale: 1 }}
        transition={{ type: "spring", duration: 0.45, bounce: 0.3 }}
        className="grid size-[18px] shrink-0 place-items-center rounded-full bg-red-500/15 text-red-600 dark:text-red-400"
      >
        <X className="size-3" strokeWidth={3} aria-hidden />
      </motion.span>
    );
  }
  if (step.status === "active") {
    return (
      <span className="border-foreground/30 text-foreground grid size-[18px] shrink-0 place-items-center rounded-full border">
        <Loader2 className="size-3 motion-safe:animate-spin" aria-hidden />
      </span>
    );
  }
  return (
    <span className="border-muted-foreground/50 grid size-[18px] shrink-0 rounded-full border" />
  );
}

function TimelineRow({
  step,
  first,
  last,
  revealProps,
}: {
  step: TxStep;
  first: boolean;
  last: boolean;
  revealProps: ReturnType<typeof reveal> | Record<string, never>;
}) {
  // Steps already done when the row mounts (e.g. on expand) don't replay.
  const [draw] = useState(step.status !== "done");
  const reached = step.status !== "pending";

  return (
    <motion.li
      {...revealProps}
      className="text-muted-foreground relative flex items-start gap-2 py-1 text-sm"
    >
      {/* Trunk to the next step; fills once this step is done. */}
      {!last ? (
        <span
          aria-hidden
          className={cn(
            "bg-border absolute bottom-0 -left-5 w-px overflow-hidden",
            first ? "-top-2" : "top-0",
          )}
        >
          <motion.span
            initial={false}
            animate={{ scaleY: step.status === "done" ? 1 : 0 }}
            transition={{ duration: 0.4, ease: "easeInOut" }}
            className="bg-foreground/60 block h-full w-full origin-top"
          />
        </span>
      ) : null}
      {/* Curved elbow into the step icon; lights up once the step is reached. */}
      <span
        aria-hidden
        className={cn(
          "absolute -left-5 w-3.5 rounded-bl-[10px] border-b border-l transition-colors",
          first ? "-top-2 h-[21px]" : "top-0 h-[13px]",
          reached ? "border-foreground/60" : "border-border",
          step.status === "failed" && "border-red-500/60",
        )}
        style={{
          transitionDuration: "300ms",
          transitionDelay: reached ? "300ms" : undefined,
        }}
      />
      <StepIcon step={step} draw={draw} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "truncate transition-colors",
              step.status === "done" && "text-foreground",
              step.status === "active" && "font-medium",
            )}
            style={{ transitionDuration: "300ms" }}
          >
            {step.status === "active" ? (
              <Shimmer>{step.label}</Shimmer>
            ) : (
              step.label
            )}
          </span>
          {step.status === "done" && step.hash ? (
            <motion.span
              initial={draw ? { opacity: 0, x: -4 } : false}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.25, delay: 0.15 }}
              className="flex shrink-0"
            >
              {step.explorerUrl ? (
                <a
                  href={step.explorerUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-muted-foreground/80 hover:text-foreground focus-visible:ring-ring flex items-center gap-1 rounded text-xs underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:outline-none"
                >
                  {shortHash(step.hash)}
                  <ExternalLink className="size-3" aria-hidden />
                </a>
              ) : (
                <span className="text-muted-foreground/80 text-xs">
                  {shortHash(step.hash)}
                </span>
              )}
            </motion.span>
          ) : null}
          {step.status === "done" && (step.durationMs ?? 0) >= 1000 ? (
            <span className="text-muted-foreground/70 ml-auto shrink-0 text-xs tabular-nums">
              {formatDuration(step.durationMs ?? 0)}
            </span>
          ) : null}
        </div>
        {step.detail ? (
          <p className="text-muted-foreground/80 mt-0.5 truncate text-xs">
            {step.detail}
          </p>
        ) : null}
        {step.progress && step.status === "active" ? (
          <div className="mt-1 flex items-center gap-2">
            <Bar
              percent={
                step.progress.total > 0
                  ? Math.min(
                      Math.max(
                        (step.progress.current / step.progress.total) * 100,
                        0,
                      ),
                      100,
                    )
                  : 0
              }
              status="pending"
              className="w-20"
            />
            <span className="text-[11px] tabular-nums">
              {step.progress.current}/{step.progress.total}{" "}
              {step.progress.label ?? "confirmations"}
            </span>
          </div>
        ) : null}
      </div>
    </motion.li>
  );
}

function FailureBlock({
  failure,
  revealProps,
}: {
  failure: TxFailure;
  revealProps: ReturnType<typeof reveal> | Record<string, never>;
}) {
  return (
    <motion.div {...revealProps} className="mt-3 rounded-xl bg-red-500/10 p-3">
      <p className="text-sm font-medium text-red-600 dark:text-red-400">
        {failure.message}
      </p>
      <div className="bg-background/50 mt-2 rounded-lg p-2.5">
        {failure.fundsAt ? (
          <p className="text-muted-foreground mb-2 text-xs">
            Funds:{" "}
            <span className="text-foreground font-medium">
              {failure.fundsAt}
            </span>
          </p>
        ) : null}
        {failure.onRetry || failure.onWithdraw ? (
          <div className="relative z-10 flex gap-2">
            {failure.onRetry ? (
              <button
                type="button"
                onClick={failure.onRetry}
                className="bg-foreground/[0.07] text-foreground hover:bg-foreground/[0.12] focus-visible:ring-ring rounded-lg px-2.5 py-1 text-xs font-medium transition-[background-color,scale] duration-100 focus-visible:ring-2 focus-visible:outline-none active:scale-95"
              >
                Retry
              </button>
            ) : null}
            {failure.onWithdraw ? (
              <button
                type="button"
                onClick={failure.onWithdraw}
                className="bg-foreground/[0.04] text-muted-foreground hover:bg-foreground/[0.1] hover:text-foreground focus-visible:ring-ring rounded-lg px-2.5 py-1 text-xs font-medium transition-[background-color,scale] duration-100 focus-visible:ring-2 focus-visible:outline-none active:scale-95"
              >
                Withdraw
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </motion.div>
  );
}

function TxToast({
  toast: data,
  expanded,
  onToggle,
  onResize,
}: {
  toast: TxToastData;
  expanded: boolean;
  onToggle: () => void;
  /** Called after the card's resting height changes (e.g. for Sonner). */
  onResize?: () => void;
}) {
  const card = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLButtonElement>(null);
  const refocus = useRef(false);
  const reduce = useReducedMotion();
  const [now, setNow] = useState(() => Date.now());
  const [height, setHeight] = useState<number | null>(null);
  const surfaceHeight = useMotionValue(0);
  const resize = useRef(onResize);

  // While collapsing, the expanded content stays as a fading ghost so the
  // shrinking card never shows up empty.
  const [leaving, setLeaving] = useState(false);
  const [previousExpanded, setPreviousExpanded] = useState(expanded);
  if (previousExpanded !== expanded) {
    setPreviousExpanded(expanded);
    setLeaving(!expanded);
  }

  useEffect(() => {
    resize.current = onResize;
  }, [onResize]);

  useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(() => setLeaving(false), 385);
    return () => window.clearTimeout(timer);
  }, [leaving]);

  // The card's real height follows its content; the surface animates to it.
  useLayoutEffect(() => {
    const node = content.current;
    if (!node) return;
    let first = true;
    const measure = () => {
      const next = node.offsetHeight;
      setHeight(next);
      if (first || reduce) surfaceHeight.set(next);
      else animate(surfaceHeight, next, spring);
      first = false;
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [reduce, surfaceHeight]);

  useLayoutEffect(() => {
    if (height !== null) resize.current?.();
  }, [height]);

  useEffect(() => {
    if (!expanded) return;
    const onPointer = (event: PointerEvent) => {
      if (!card.current?.contains(event.target as Node)) onToggle();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        refocus.current = Boolean(
          card.current?.contains(document.activeElement),
        );
        onToggle();
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [expanded, onToggle]);

  // The header button remounts between layouts; hand focus back after a toggle.
  useEffect(() => {
    if (!refocus.current) return;
    refocus.current = false;
    headerRef.current?.focus();
  }, [expanded]);

  const toggle = () => {
    refocus.current = Boolean(card.current?.contains(document.activeElement));
    onToggle();
  };

  useEffect(() => {
    if (!data.etaMs || data.status === "success" || data.status === "failed") {
      return;
    }
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [data.etaMs, data.status]);

  const doneCount = data.steps.filter((step) => step.status === "done").length;
  const percent = data.steps.length
    ? Math.round((doneCount / data.steps.length) * 100)
    : 0;
  const active = data.steps.find((step) => step.status === "active");
  const failed = data.steps.find((step) => step.status === "failed");
  const last = data.steps[data.steps.length - 1];

  const currentLabel =
    data.status === "success" && last
      ? last.detail
        ? `${last.label} · ${last.detail}`
        : last.label
      : (active?.label ?? failed?.label ?? "Preparing…");

  let etaText: string | null = null;
  if (data.status === "success") {
    etaText = "Done";
  } else if (data.status === "failed") {
    etaText = "Stopped";
  } else if (data.etaMs) {
    const remaining = data.startedAt + data.etaMs - now;
    etaText =
      remaining > 0
        ? `~${Math.ceil(remaining / 1000)}s left`
        : "Taking longer than usual";
  }

  // `live` is false for the fading ghost: no shared ids, no entry reveals,
  // and the shared pieces stay invisible because the live copies fly.
  const header = (isExpanded: boolean, live: boolean) => (
    <button
      type="button"
      ref={live ? headerRef : undefined}
      aria-expanded={isExpanded}
      onClick={toggle}
      tabIndex={live ? undefined : -1}
      className={cn(
        "focus-visible:ring-ring flex min-w-0 cursor-pointer items-center rounded-lg text-left focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset",
        isExpanded
          ? "flex-1 gap-3"
          : "bg-foreground/[0.06] active:bg-foreground/[0.11] gap-1.5 px-2 py-1 transition-colors duration-100 after:absolute after:inset-0",
      )}
    >
      {data.icon ? (
        // Shared between states, so the logo flies with the title.
        <motion.span
          layoutId={live ? "asset" : undefined}
          style={{ borderRadius: 999 }}
          className={cn(
            "after:ring-foreground/10 relative shrink-0 overflow-hidden after:absolute after:inset-0 after:rounded-full after:ring-1 after:ring-inset",
            isExpanded ? "size-10" : "size-4",
            !live && "invisible",
          )}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={data.icon}
            alt=""
            className="absolute inset-0 size-full object-cover"
          />
        </motion.span>
      ) : isExpanded ? (
        <motion.span
          {...(live ? reveal(0.04) : {})}
          className="bg-foreground/[0.06] text-muted-foreground grid size-10 shrink-0 place-items-center rounded-xl"
        >
          <ArrowLeftRight className="size-5" aria-hidden />
        </motion.span>
      ) : null}
      <span className="flex min-w-0 flex-1 flex-col items-start">
        <motion.span
          layoutId={live ? "title" : undefined}
          className={cn(
            "max-w-full truncate",
            isExpanded
              ? "text-xl font-semibold tracking-tight"
              : "text-sm font-medium",
            !live && "invisible",
          )}
        >
          {data.title}
        </motion.span>
        {isExpanded && data.subtitle ? (
          <motion.span
            {...(live ? reveal(0.08) : {})}
            className="text-muted-foreground max-w-full truncate text-xs"
          >
            {data.subtitle}
          </motion.span>
        ) : null}
      </span>
    </button>
  );

  const expandedBody = (live: boolean) => {
    const rv = (delay: number) => (live ? reveal(delay) : {});
    return (
      <>
        <div className="flex items-start justify-between gap-3">
          {header(true, live)}
          <motion.button
            {...rv(0.12)}
            type="button"
            aria-label="Dismiss notification"
            onClick={() => dismissToast(data.id)}
            tabIndex={live ? undefined : -1}
            className="bg-foreground/[0.06] text-muted-foreground hover:bg-foreground/[0.1] hover:text-foreground focus-visible:ring-ring grid size-9 shrink-0 place-items-center rounded-full transition-[background-color,scale] duration-100 focus-visible:ring-2 focus-visible:outline-none active:scale-90"
          >
            <X className="size-4" aria-hidden />
          </motion.button>
        </div>

        <div className="bg-foreground/[0.05] text-muted-foreground mt-3 flex w-fit items-center gap-2 rounded-full px-2.5 py-1.5 text-sm">
          <motion.span {...rv(0.05)} className="flex items-center gap-2">
            <CheckCircle2 className="size-4" aria-hidden />
            {doneCount} of {data.steps.length}
          </motion.span>
          <Bar
            layoutId={live ? "progress" : undefined}
            percent={percent}
            status={data.status}
            className={cn("w-28", !live && "invisible")}
          />
          <AnimatedPercent
            value={percent}
            layoutId={live ? "percent" : undefined}
            className={live ? undefined : "invisible"}
          />
        </div>

        <ul className="mt-1 ml-[19px] pt-2 pl-5">
          {data.steps.map((step, index) => (
            <TimelineRow
              key={step.id}
              step={step}
              first={index === 0}
              last={index === data.steps.length - 1}
              revealProps={rv(0.06 + index * 0.03)}
            />
          ))}
        </ul>

        {data.failure ? (
          <FailureBlock failure={data.failure} revealProps={rv(0.16)} />
        ) : null}

        <motion.div {...rv(0.16)} className="mt-4 space-y-2.5">
          <div className="text-muted-foreground flex items-center gap-2 text-sm">
            <StatusIcon status={data.status} className="size-4" />
            <span className="w-20">Status</span>
            <span
              className={cn(
                "flex items-center gap-1 rounded-lg px-2.5 py-1 font-medium",
                statusTint[data.status],
              )}
            >
              {statusLabel[data.status]}
            </span>
            {etaText ? (
              <span aria-hidden className="ml-auto text-xs whitespace-nowrap">
                {etaText}
              </span>
            ) : null}
          </div>
          {data.paid ? (
            <div className="text-muted-foreground flex items-center gap-2 text-sm">
              <Wallet className="size-4" aria-hidden />
              <span className="w-20">Paid</span>
              <span className="bg-foreground/[0.06] text-foreground rounded-lg px-2.5 py-1 font-medium">
                {data.paid}
              </span>
              {data.fee ? (
                <span className="text-muted-foreground text-xs">
                  · Fee {data.fee}
                </span>
              ) : null}
            </div>
          ) : null}
        </motion.div>

        {data.chains && data.chains.length > 0 ? (
          <div className="mt-4 flex flex-wrap gap-2">
            {data.chains.map((chain) => (
              <ChainPill key={chain.name} chain={chain} open live={live} />
            ))}
          </div>
        ) : null}
      </>
    );
  };

  const collapsedBody = (
    <>
      <div className="flex items-center gap-2">
        {header(false, true)}
        <span className="ml-auto flex shrink-0 items-center gap-2 text-sm">
          <Bar
            layoutId="progress"
            percent={percent}
            status={data.status}
            className="w-12"
          />
          <AnimatedPercent value={percent} layoutId="percent" />
        </span>
      </div>

      <div className="text-muted-foreground mt-2.5 flex items-center gap-2 text-sm">
        {data.status === "success" ? (
          <DoneBadge
            draw
            className="size-4 bg-green-500/15 text-green-600 dark:text-green-400"
          />
        ) : data.status === "failed" ? (
          <X
            className="size-4 shrink-0 text-red-600 dark:text-red-400"
            aria-hidden
          />
        ) : (
          <Loader2
            className="size-4 shrink-0 motion-safe:animate-spin"
            aria-hidden
          />
        )}
        <span className="relative flex min-w-0 overflow-hidden">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={currentLabel}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className="text-foreground truncate font-medium"
            >
              {data.status === "signing" || data.status === "pending" ? (
                <Shimmer>{currentLabel}</Shimmer>
              ) : (
                currentLabel
              )}
            </motion.span>
          </AnimatePresence>
        </span>
        {data.status === "failed" ? (
          data.failure?.onRetry ? (
            <button
              type="button"
              onClick={data.failure.onRetry}
              className="bg-foreground/[0.07] text-foreground hover:bg-foreground/[0.12] focus-visible:ring-ring relative z-10 ml-auto shrink-0 rounded-lg px-2.5 py-1 text-xs font-medium transition-[background-color,scale] duration-100 focus-visible:ring-2 focus-visible:outline-none active:scale-95"
            >
              Retry
            </button>
          ) : null
        ) : (
          <>
            {etaText ? (
              <span
                aria-hidden
                className="ml-auto shrink-0 text-xs whitespace-nowrap"
              >
                {etaText}
              </span>
            ) : null}
            {data.chains && data.chains.length > 0 ? (
              <span
                className="flex shrink-0 -space-x-1.5"
                aria-label={data.chains.map((chain) => chain.name).join(", ")}
              >
                {data.chains.map((chain) => (
                  <ChainPill key={chain.name} chain={chain} open={false} />
                ))}
              </span>
            ) : null}
          </>
        )}
      </div>
    </>
  );

  return (
    <MotionConfig transition={spring} reducedMotion="user">
      <LayoutGroup id={data.id}>
        <div
          ref={card}
          // Mutes Sonner's live region inside the card; TxToaster's own
          // region announces each step once.
          aria-live="off"
          style={{ height: height ?? undefined }}
          className="text-foreground pointer-events-auto relative w-full font-sans"
        >
          <motion.div
            style={{ height: surfaceHeight, borderRadius: 18 }}
            className={cn(
              // Hairline edge, a tight contact shadow and a soft ambient one;
              // dark mode adds a lit top edge. The open card sits higher.
              "bg-card absolute inset-x-0 bottom-0 overflow-hidden transition-shadow duration-300",
              expanded
                ? "shadow-[0_0_0_1px_rgb(0_0_0/0.06),0_1px_2px_rgb(0_0_0/0.05),0_16px_40px_-8px_rgb(0_0_0/0.16)] dark:shadow-[0_0_0_1px_rgb(255_255_255/0.09),inset_0_1px_0_rgb(255_255_255/0.07),0_1px_2px_rgb(0_0_0/0.5),0_20px_48px_-8px_rgb(0_0_0/0.65)]"
                : "shadow-[0_0_0_1px_rgb(0_0_0/0.06),0_1px_2px_rgb(0_0_0/0.05),0_6px_18px_-6px_rgb(0_0_0/0.12)] dark:shadow-[0_0_0_1px_rgb(255_255_255/0.09),inset_0_1px_0_rgb(255_255_255/0.07),0_1px_2px_rgb(0_0_0/0.5),0_8px_24px_-6px_rgb(0_0_0/0.55)]",
              data.status === "failed" &&
                "bg-linear-to-b from-red-500/[0.06] to-transparent",
            )}
          >
            {leaving ? (
              <motion.div
                aria-hidden
                inert
                initial={{ opacity: 1 }}
                animate={{ opacity: 0 }}
                transition={{ duration: 0.34, ease: "easeOut" }}
                className="pointer-events-none absolute inset-x-0 bottom-0 p-4"
              >
                {expandedBody(false)}
              </motion.div>
            ) : null}
            <motion.div
              ref={content}
              layoutScroll
              className={cn(
                "absolute inset-x-0 bottom-0",
                expanded
                  ? "max-h-[calc(100dvh-4rem)] [scrollbar-width:thin] overflow-x-hidden overflow-y-auto overscroll-contain p-4"
                  : "p-3",
              )}
            >
              {expanded ? expandedBody(true) : collapsedBody}
            </motion.div>
          </motion.div>
        </div>
      </LayoutGroup>
    </MotionConfig>
  );
}

// Renders one store toast inside Sonner's toast slot.
function SonnerTxToast({ id }: { id: string }) {
  const { toasts, expandedId } = useTxStore();
  const current = toasts.find((toast) => toast.id === id);
  // Keep the last data so Sonner's exit animation still has a card to move.
  const [last, setLast] = useState(current);
  if (current && current !== last) setLast(current);
  const data = current ?? last;
  if (!data) return null;
  return (
    <TxToast
      toast={data}
      expanded={expandedId === id}
      onToggle={() => setExpandedToast(expandedId === id ? null : id)}
      onResize={() => show(id)}
    />
  );
}

const sonnerId = (id: string) => `tx-toast:${id}`;

// Ids hidden from code: Sonner still fires onDismiss, which must not delete
// a toast that only moved to the store's queue.
const closing = new Set<string>();

// Calling custom() again with the same id makes Sonner re-measure the height.
function show(id: string) {
  if (!getTxToastHandle(id)) return;
  sonner.custom(() => <SonnerTxToast id={id} />, {
    id: sonnerId(id),
    duration: Infinity,
    unstyled: true,
    className: "flex w-(--width) flex-col justify-end",
    onDismiss: () => {
      if (closing.delete(id)) return;
      dismissToast(id);
    },
  });
}

/**
 * Bridges the tx toast store to shadcn's Sonner `<Toaster />`, which must be
 * mounted in the app. Optionally re-attaches app logic to restored toasts.
 */
export default function TxToaster({
  onResume,
}: {
  /** Re-attaches app logic to toasts restored after a reload. */
  onResume?: (toast: TxToastData, handle: TxToastHandle) => void;
}) {
  const { toasts, announcement, announced } = useTxStore();
  const shown = useRef(new Set<string>());
  const resume = useRef(onResume);

  useEffect(() => {
    resume.current = onResume;
  }, [onResume]);

  useEffect(() => {
    const restored = hydrateTxToasts();
    restored.forEach((toast) => {
      const handle = getTxToastHandle(toast.id);
      if (handle) resume.current?.(toast, handle);
    });
  }, []);

  useEffect(() => {
    const live = new Set(toasts.map((toast) => toast.id));
    toasts.forEach((toast) => {
      if (shown.current.has(toast.id)) return;
      shown.current.add(toast.id);
      // Shown again (promoted or recreated): a marker left by an earlier hide
      // must not swallow this instance's dismissal.
      closing.delete(toast.id);
      show(toast.id);
    });
    shown.current.forEach((id) => {
      if (live.has(id)) return;
      shown.current.delete(id);
      closing.add(id);
      sonner.dismiss(sonnerId(id));
    });
  }, [toasts]);

  return (
    <div aria-live="polite" className="sr-only">
      <span key={announced}>{announcement}</span>
    </div>
  );
}
