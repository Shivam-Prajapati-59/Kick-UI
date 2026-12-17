"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";
import {
  AnimatePresence,
  motion,
  useDragControls,
  useReducedMotion,
  type Transition,
} from "motion/react";
import { Check, Copy, ExternalLink, RefreshCw, X } from "lucide-react";
import {
  AddressKey,
  CSS,
  formatClock,
  Icon,
  projectFlick,
  Skeleton,
  useIsSheet,
  useSecondsLeft,
} from "./deposit-modal-parts";

/* -------------------------------------------------------------------------- */
/*  Types                                                                     */
/* -------------------------------------------------------------------------- */

export interface DepositTokenInfo {
  /** e.g. `"USDC"` */
  symbol: string;
  /** Token icon image URL. */
  iconUrl: string;
}

export interface DepositNetworkInfo {
  /** e.g. `"Solana"` */
  name: string;
  /** Network icon image URL. */
  iconUrl: string;
  /** Any CSS color. Tints the glow, focus ring and copy confirmation. */
  color?: string;
}

export interface DepositModalProps {
  /** Whether the modal is open. */
  open: boolean;
  /** Fired when the open state changes. */
  onOpenChange: (open: boolean) => void;
  /** Deposit address shown to the user. */
  address: string;
  /** Deposit amount shown. @default "0.000" */
  amount?: string;
  /** Small label above the amount. */
  amountLabel?: string;
  /** Token being deposited. */
  token: DepositTokenInfo;
  /** Network the deposit goes to. */
  network: DepositNetworkInfo;
  /** Base URL of the block explorer for the address link. @default "https://solscan.io/account" */
  explorerBaseUrl?: string;
  /** Shown in the footer strip, e.g. `"10"`. */
  minDeposit?: string;
  /** When these deposit details stop being valid. */
  expiresAt?: Date | number;
  /** Extra footer copy, appended after the built-in "send only" warning. */
  notice?: React.ReactNode;
  /** Refreshes the deposit details. */
  onRefresh?: () => void;
  /** Whether a refresh is in flight. @default false */
  isRefreshing?: boolean;
  /** Data state. Defaults to "ready". */
  status?: "ready" | "loading" | "failed";
  /** Shown as a Retry button in the failed state, only when passed. */
  onRetry?: () => void;
}

let bodyLockCount = 0;
let savedBodyOverflow: string | null = null;

/* -------------------------------------------------------------------------- */
/*  Modal                                                                     */
/* -------------------------------------------------------------------------- */

const DepositModal = ({
  open,
  onOpenChange,
  address,
  amount = "0.000",
  amountLabel,
  token,
  network,
  explorerBaseUrl = "https://solscan.io/account",
  minDeposit,
  expiresAt,
  notice,
  onRefresh,
  isRefreshing = false,
  status = "ready",
  onRetry,
}: DepositModalProps) => {
  const reduce = !!useReducedMotion();
  const isSheet = useIsSheet();
  const dragControls = useDragControls();
  const uid = React.useId();
  const titleId = `${uid}-title`;
  const descId = `${uid}-desc`;

  const [mounted, setMounted] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const panelRef = React.useRef<HTMLDivElement>(null);
  const lastFocus = React.useRef<HTMLElement | null>(null);
  const closeRef = React.useRef<HTMLButtonElement>(null);
  const copyRef = React.useRef<HTMLButtonElement>(null);
  const copyTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const pressStartedOnBackdrop = React.useRef(false);
  const onOpenChangeRef = React.useRef(onOpenChange);
  const addressRef = React.useRef(address);
  // Ref sync belongs in an effect — writing it during render breaks
  // concurrent rendering (the next render may discard the write).
  React.useEffect(() => {
    onOpenChangeRef.current = onOpenChange;
  });
  React.useEffect(() => {
    addressRef.current = address;
  });

  const secondsLeft = useSecondsLeft(open ? expiresAt : undefined);
  const isExpired = secondsLeft === 0;
  const canRefresh = typeof onRefresh === "function";
  const loading = status === "loading";
  const failed = status === "failed";
  const close = React.useCallback(() => onOpenChangeRef.current(false), []);
  const explorerHref = React.useMemo(() => {
    if (!address.trim() || isExpired) return null;
    try {
      const url = new URL(explorerBaseUrl);
      if (url.protocol !== "https:" && url.protocol !== "http:") return null;
      url.pathname = `${url.pathname.replace(/\/+$/, "")}/${encodeURIComponent(address)}`;
      return url.href;
    } catch {
      return null;
    }
  }, [address, explorerBaseUrl, isExpired]);

  // Mount flag gates SSR output (`if (!mounted) return null`). Deferred via
  // rAF so the state update is async — a sync setState in the effect body
  // would cascade renders.
  React.useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);
  React.useEffect(
    () => () => {
      if (copyTimer.current) clearTimeout(copyTimer.current);
    },
    [],
  );
  // Reset the copied indicator when its context changes. The reset is
  // scheduled async — a sync setState in the effect body would cascade.
  React.useEffect(() => {
    if (copyTimer.current) clearTimeout(copyTimer.current);
    const resetTimer = setTimeout(() => setCopied(false), 0);
    return () => clearTimeout(resetTimer);
  }, [address, open]);

  // Escape, scroll lock without layout shift, focus in / focus restore.
  // Waits for `mounted`: a modal that starts open has no panel before it.
  React.useEffect(() => {
    if (!open || !mounted) return;
    const previouslyFocused =
      document.activeElement instanceof HTMLElement &&
      document.activeElement !== document.body
        ? document.activeElement
        : null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onOpenChangeRef.current(false);
    };
    document.addEventListener("keydown", onKey);

    if (bodyLockCount === 0) {
      savedBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
    }
    bodyLockCount += 1;
    // Never pull focus into a document that does not already have it: the docs
    // preview mounts this open inside an iframe, and focusing would steal the
    // caret from the surrounding page. Wait until this document gains focus.
    let raf = 0;
    const focusInitial = () => {
      // A frame later, so a click or Tab that brought focus here lands first.
      raf = requestAnimationFrame(() => {
        // Focus may have left this document during that frame (docs preview
        // iframe). Wait for the next focus event instead of stealing it.
        if (!document.hasFocus()) {
          window.addEventListener("focus", focusInitial, { once: true });
          return;
        }
        if (panelRef.current?.contains(document.activeElement)) return;
        if (copyRef.current?.disabled) closeRef.current?.focus();
        else copyRef.current?.focus();
      });
    };
    if (document.hasFocus()) focusInitial();
    else window.addEventListener("focus", focusInitial, { once: true });

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("focus", focusInitial);
      document.removeEventListener("keydown", onKey);
      bodyLockCount -= 1;
      if (bodyLockCount === 0 && savedBodyOverflow !== null) {
        document.body.style.overflow = savedBodyOverflow;
        savedBodyOverflow = null;
      }
      previouslyFocused?.focus?.();
    };
  }, [open, mounted]);

  // Loading, failure or expiry can disable or hide the focused control, and the
  // dialog stays open, so focus would drop to the body. Move it to Close instead.
  React.useEffect(() => {
    const el = lastFocus.current;
    if (!open || !el) return;
    const available =
      el.isConnected &&
      !el.matches(":disabled") &&
      el.getClientRects().length > 0 &&
      getComputedStyle(el).visibility !== "hidden" &&
      (el.tagName !== "A" || el.hasAttribute("href"));
    if (!available && document.hasFocus()) closeRef.current?.focus();
  }, [
    loading,
    failed,
    isExpired,
    open,
    isRefreshing,
    canRefresh,
    onRetry,
    explorerHref,
  ]);

  const trapTab = (e: React.KeyboardEvent) => {
    if (e.key !== "Tab") return;
    // Skip controls hidden by the loading skeleton or the failed stub.
    const nodes = Array.from(
      panelRef.current?.querySelectorAll<HTMLElement>(
        'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])',
      ) ?? [],
    ).filter(
      (el) =>
        el.getClientRects().length > 0 &&
        getComputedStyle(el).visibility !== "hidden",
    );
    if (nodes.length === 0) return;
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  const copyAddress = async () => {
    if (!address.trim() || isExpired) return;
    const copying = address;
    let didCopy = false;
    try {
      await navigator.clipboard.writeText(address);
      didCopy = true;
    } catch {
      const ta = document.createElement("textarea");
      ta.value = address;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      try {
        document.body.appendChild(ta);
        ta.select();
        didCopy = document.execCommand("copy");
      } finally {
        ta.remove();
      }
    }
    // The address may have changed while the copy was pending.
    if (!didCopy || addressRef.current !== copying) return;
    navigator.vibrate?.(8);
    setCopied(true);
    if (copyTimer.current) clearTimeout(copyTimer.current);
    copyTimer.current = setTimeout(() => setCopied(false), 2200);
  };

  /* ---- motion ---------------------------------------------------------- */

  // Micro open: a short fade-and-nudge tween (no spring, no stagger).
  // Content appears with the panel, no choreographed cascade.
  // The mobile sheet keeps its standard slide-up.
  const panelMotion = isSheet
    ? {
        initial: { y: "100%" },
        animate: { y: 0 },
        exit: { y: "100%" },
      }
    : reduce
      ? {
          initial: { opacity: 0 },
          animate: { opacity: 1 },
          exit: { opacity: 0 },
        }
      : {
          // Opacity + slide only: scaling a masked panel resamples its
          // notch edges every frame, which reads as border flicker.
          initial: { opacity: 0, y: 6 },
          animate: { opacity: 1, y: 0 },
          exit: { opacity: 0, y: 4 },
        };
  const panelTransition: Transition = reduce
    ? { duration: 0 }
    : isSheet
      ? { type: "spring", stiffness: 420, damping: 36 }
      : { duration: 0.18, ease: "easeOut" };

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="deposit-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduce ? 0 : 0.2 }}
          onPointerDown={(e) => {
            pressStartedOnBackdrop.current = e.target === e.currentTarget;
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget && pressStartedOnBackdrop.current)
              close();
          }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 backdrop-blur-sm contrast-more:bg-black/80 contrast-more:backdrop-blur-none sm:items-center sm:p-4 [@media(prefers-reduced-transparency:reduce)]:bg-black/80 [@media(prefers-reduced-transparency:reduce)]:backdrop-blur-none"
        >
          <style>{CSS}</style>

          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={descId}
            onKeyDown={trapTab}
            onFocus={(e) => {
              lastFocus.current = e.target as HTMLElement;
            }}
            {...panelMotion}
            transition={panelTransition}
            drag={isSheet ? "y" : false}
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.7 }}
            onDragEnd={(_, info) => {
              const height = panelRef.current?.offsetHeight;
              if (!height) return;
              const projected = info.offset.y + projectFlick(info.velocity.y);
              if (projected > height * 0.4) close();
            }}
            className="max-h-[calc(100dvh-3rem)] w-full max-w-none overflow-y-auto overscroll-contain sm:max-h-[calc(100dvh-2rem)] sm:max-w-[440px]"
          >
            <div
              className="dm-root"
              aria-busy={loading || undefined}
              style={
                { "--net": network.color ?? "#8b7bff" } as React.CSSProperties
              }
            >
              {/* ------------------------- Ticket top ------------------------- */}
              <section className="dm-piece dm-top dm-grain text-foreground px-5 pt-3 pb-7 sm:pt-5">
                <div className="dm-in">
                  {/* Sheet grabber (mobile only) */}
                  <div
                    onPointerDown={(e) => dragControls.start(e)}
                    className="mx-auto mb-2 flex h-5 w-16 cursor-grab touch-none items-center justify-center sm:hidden"
                    aria-hidden
                  >
                    <span className="bg-foreground/20 h-1 w-9 rounded-full" />
                  </div>

                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h2
                        id={titleId}
                        className="dm-display text-[19px] leading-tight font-semibold tracking-tight"
                      >
                        Deposit {token.symbol}
                      </h2>
                      <p
                        id={descId}
                        className="text-muted-foreground mt-1 text-[13px] leading-snug"
                      >
                        Send {token.symbol} to this address on the{" "}
                        {network.name} network.
                      </p>
                    </div>
                    <button
                      ref={closeRef}
                      type="button"
                      onClick={close}
                      aria-label="Close"
                      className="dm-focus text-muted-foreground hover:bg-foreground/5 hover:text-foreground -mt-2 grid size-9 shrink-0 place-items-center rounded-xl transition-colors"
                    >
                      <X className="size-[18px]" />
                    </button>
                  </div>

                  <div className="mt-6 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      {amountLabel && (
                        <p className="text-muted-foreground mb-1 text-xs font-medium">
                          {amountLabel}
                        </p>
                      )}
                      <div className="mt-1 flex items-center gap-3">
                        <Skeleton
                          loading={loading}
                          className="shrink-0 rounded-full"
                        >
                          <Icon
                            src={token.iconUrl}
                            label={token.symbol}
                            className="size-7 shrink-0 rounded-full"
                          />
                        </Skeleton>
                        <Skeleton loading={loading}>
                          <span className="dm-display flex items-baseline gap-1.5">
                            <span className="relative inline-flex min-w-0 overflow-hidden text-[clamp(1.5rem,9vw,2.375rem)] leading-none font-semibold tracking-[-0.03em] break-all tabular-nums">
                              <AnimatePresence mode="popLayout" initial={false}>
                                <motion.span
                                  key={amount}
                                  initial={
                                    reduce
                                      ? false
                                      : {
                                          y: "45%",
                                          opacity: 0,
                                          filter: "blur(3px)",
                                        }
                                  }
                                  animate={{
                                    y: 0,
                                    opacity: 1,
                                    filter: "blur(0px)",
                                  }}
                                  exit={
                                    reduce
                                      ? { opacity: 0 }
                                      : {
                                          y: "-45%",
                                          opacity: 0,
                                          filter: "blur(3px)",
                                        }
                                  }
                                  transition={{ duration: reduce ? 0 : 0.22 }}
                                  className="inline-block"
                                >
                                  {amount}
                                </motion.span>
                              </AnimatePresence>
                            </span>
                            <span className="text-muted-foreground text-sm font-medium">
                              {token.symbol}
                            </span>
                          </span>
                        </Skeleton>
                      </div>
                    </div>
                    <div className="flex min-w-0 shrink-0 items-center gap-1">
                      <Skeleton
                        loading={loading}
                        className="min-w-0 rounded-xl"
                      >
                        <span className="bg-foreground/6 flex min-w-0 items-center gap-1.5 rounded-xl py-2 pr-2.5 pl-1.5 text-xs font-medium">
                          <Icon
                            src={network.iconUrl}
                            label={network.name}
                            className="size-4 rounded-full"
                          />
                          <span className="max-w-24 truncate sm:max-w-32">
                            {network.name}
                          </span>
                        </span>
                      </Skeleton>
                      {canRefresh && (
                        <button
                          type="button"
                          onClick={onRefresh}
                          disabled={isRefreshing || loading || failed}
                          aria-label="Refresh deposit details"
                          className="dm-focus text-muted-foreground hover:bg-foreground/5 hover:text-foreground grid size-8 place-items-center rounded-full transition-colors disabled:pointer-events-none"
                        >
                          <motion.span
                            className="block"
                            animate={
                              reduce
                                ? undefined
                                : { rotate: isRefreshing ? 360 : 0 }
                            }
                            transition={
                              isRefreshing
                                ? {
                                    repeat: Infinity,
                                    duration: 0.9,
                                    ease: "linear",
                                  }
                                : { duration: 0 }
                            }
                          >
                            <RefreshCw className="size-4" />
                          </motion.span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </section>

              {/* --------------------------- Ticket stub ---------------------- */}
              <section className="dm-piece dm-stub dm-grain text-foreground">
                <span className="dm-perf" aria-hidden />

                <div className="relative">
                  <div className={cn("dm-in px-5 pb-5", failed && "invisible")}>
                    <div className="mt-5 mb-2.5 flex items-center justify-between">
                      <p className="text-[13px] font-medium">Deposit address</p>
                      {explorerHref && (
                        <Skeleton loading={loading} className="shrink-0">
                          <a
                            // No href while hidden, so Tab cannot land on it.
                            href={loading || failed ? undefined : explorerHref}
                            target="_blank"
                            rel="noreferrer"
                            className="dm-focus text-muted-foreground hover:text-foreground flex shrink-0 items-center gap-1 rounded text-xs font-medium transition-colors"
                          >
                            View on explorer
                            <ExternalLink className="size-3.5" />
                          </a>
                        </Skeleton>
                      )}
                    </div>

                    <div>
                      <Skeleton loading={loading} className="w-full rounded-xl">
                        <button
                          ref={copyRef}
                          type="button"
                          onClick={copyAddress}
                          disabled={
                            !address.trim() || isExpired || loading || failed
                          }
                          aria-label={`Copy deposit address ${address}`}
                          className="dm-focus bg-foreground/[0.05] hover:bg-foreground/[0.08] flex w-full items-center gap-3 rounded-xl py-2 pr-3 pl-3.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <span
                            aria-hidden
                            className="dm-mono min-w-0 flex-1 text-[13px] leading-6 tracking-wide"
                          >
                            <AddressKey address={address} />
                          </span>
                          <span className="bg-background/70 text-muted-foreground grid size-9 shrink-0 place-items-center rounded-xl">
                            <AnimatePresence mode="popLayout" initial={false}>
                              <motion.span
                                key={copied ? "done" : "idle"}
                                initial={
                                  reduce
                                    ? false
                                    : {
                                        opacity: 0,
                                        scale: 0.6,
                                        filter: "blur(3px)",
                                      }
                                }
                                animate={{
                                  opacity: 1,
                                  scale: 1,
                                  filter: "blur(0px)",
                                }}
                                exit={
                                  reduce
                                    ? { opacity: 0 }
                                    : {
                                        opacity: 0,
                                        scale: 0.6,
                                        filter: "blur(3px)",
                                      }
                                }
                                transition={{ duration: reduce ? 0 : 0.16 }}
                                className="grid place-items-center"
                                style={
                                  copied ? { color: "var(--net)" } : undefined
                                }
                              >
                                {copied ? (
                                  <Check className="size-4" />
                                ) : (
                                  <Copy className="size-4" />
                                )}
                              </motion.span>
                            </AnimatePresence>
                          </span>
                        </button>
                      </Skeleton>
                    </div>
                  </div>

                  {/* Footer strip */}
                  <div
                    className={cn(
                      "dm-hatch dm-in px-5 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:pb-2",
                      failed && "invisible",
                    )}
                  >
                    <p className="text-foreground/80 text-[13px] leading-relaxed">
                      <Skeleton loading={loading}>
                        Send only{" "}
                        <strong className="font-semibold">
                          {token.symbol}
                        </strong>{" "}
                        on{" "}
                        <strong className="font-semibold">
                          {network.name}
                        </strong>
                        . Anything else can&rsquo;t be recovered.
                        {minDeposit && (
                          <>
                            {" "}
                            Minimum deposit is {minDeposit} {token.symbol}.
                          </>
                        )}
                        {notice && <> {notice}</>}
                      </Skeleton>
                    </p>
                    {secondsLeft != null && (
                      <p className="dm-mono text-muted-foreground mt-1.5 text-xs tabular-nums">
                        <Skeleton loading={loading}>
                          {secondsLeft > 0
                            ? `Details expire in ${formatClock(secondsLeft)}`
                            : canRefresh
                              ? "Details expired. Refresh to get a new address."
                              : "Details expired."}
                        </Skeleton>
                      </p>
                    )}
                  </div>

                  {failed && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-3 text-center">
                      <p className="text-muted-foreground text-sm">
                        Couldn&apos;t load deposit details.
                      </p>
                      {onRetry ? (
                        <button
                          type="button"
                          onClick={onRetry}
                          className="border-border bg-background hover:bg-muted focus-visible:outline-ring h-7 rounded-md border px-3 text-xs font-medium transition-[background-color,scale] duration-150 outline-none focus-visible:outline-2 focus-visible:outline-solid active:scale-[0.97] motion-reduce:transition-none"
                        >
                          Retry
                        </button>
                      ) : null}
                    </div>
                  )}
                </div>
              </section>
            </div>

            <span role="status" className="sr-only">
              {loading
                ? "Loading deposit details…"
                : failed
                  ? "Couldn't load deposit details."
                  : ""}
            </span>
            <span role="status" aria-live="polite" className="sr-only">
              {copied ? "Address copied to clipboard" : ""}
            </span>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
};

export default DepositModal;
