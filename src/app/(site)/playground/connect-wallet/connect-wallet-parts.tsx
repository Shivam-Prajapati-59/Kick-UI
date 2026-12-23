"use client";

import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";

export type WalletOption = {
  id: string;
  name: string;
  /** Image URL or data URI. The first letter shows without one. */
  icon?: string;
  /** Marks a wallet found in this browser. */
  installed?: boolean;
  /** Shown as a "Get" link when the wallet is not installed. */
  installUrl?: string;
};

export type WalletLogin = {
  id: string;
  label: string;
  icon?: ReactNode;
  /** Opens the provider's own login. */
  onSelect: () => void;
};

/** What the UI needs to know. Each provider connector returns this shape. */
export type WalletConnection = {
  status:
    | "checking"
    | "disconnected"
    | "connecting"
    | "needs-signature"
    | "signing"
    | "wrong-network"
    | "connected"
    | "error";
  /** Wallets to list, in order. */
  wallets: WalletOption[];
  /** The wallet being connected, or the connected one. */
  wallet?: WalletOption;
  address?: string;
  /** Formatted balance, like "1.284 ETH". */
  balance?: string;
  /** Network the app needs, named on the wrong network button. */
  networkName?: string;
  explorerUrl?: string;
  error?: { rejected?: boolean; message?: string };
  connect: (walletId: string) => void;
  disconnect: () => void;
  /** Stops waiting for the wallet, or clears the last error. */
  reset: () => void;
  /** Asks for the login signature. */
  sign?: () => void;
  switchNetwork?: () => Promise<unknown>;
  /** Phone wallets: `start` asks the provider for a code, then `uri` is set. */
  qr?: { uri?: string; start: () => void };
  /** Other ways in, like email or Google. */
  logins?: WalletLogin[];
};

export type Point = { x: number; y: number; scale: number };

/** Size the traveling logo is drawn at, so it only ever scales down. */
export const LOGO_SIZE = 72;

export function pointOf(element: Element): Point {
  const box = element.getBoundingClientRect();
  return { x: box.left, y: box.top, scale: box.width / LOGO_SIZE };
}

export function shortAddress(address: string) {
  return address.length > 12
    ? `${address.slice(0, 6)}…${address.slice(-4)}`
    : address;
}

export function WalletLogo({
  wallet,
  className,
}: {
  wallet?: WalletOption;
  className?: string;
}) {
  const [failedIcon, setFailedIcon] = useState<string>();
  const icon = wallet?.icon;
  return (
    <span
      aria-hidden="true"
      className={cn(
        "bg-muted text-muted-foreground relative grid shrink-0 place-items-center overflow-hidden rounded-[28%] font-semibold",
        className,
      )}
    >
      {icon && icon !== failedIcon ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={icon}
          alt=""
          draggable={false}
          onError={() => setFailedIcon(icon)}
          className="size-full object-cover"
        />
      ) : (
        wallet?.name.slice(0, 1)
      )}
      <span className="absolute inset-0 rounded-[inherit] inset-ring inset-ring-black/10 dark:inset-ring-white/12" />
    </span>
  );
}

export function Spinner() {
  return (
    <span
      aria-hidden="true"
      className="size-4 shrink-0 animate-spin rounded-full border-2 border-current border-r-transparent [animation-duration:0.7s] motion-reduce:[animation-duration:2s]"
    />
  );
}

/** Turns while waiting, closes on success, breaks apart on failure. */
export function Ring({
  state,
}: {
  state: "hidden" | "waiting" | "done" | "broken";
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "absolute -inset-[11px] transition-[opacity,scale] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]",
        state === "hidden" && "opacity-0",
        state === "broken" && "motion-safe:scale-[1.04]",
      )}
    >
      <style>{`@keyframes connect-wallet-ring{to{stroke-dashoffset:-100}}`}</style>
      <svg viewBox="0 0 94 94" className="size-full overflow-visible">
        <rect
          x="1.5"
          y="1.5"
          width="91"
          height="91"
          rx="29"
          pathLength="100"
          fill="none"
          strokeWidth="2.5"
          strokeLinecap="round"
          style={{
            strokeDasharray:
              state === "done"
                ? "100 0"
                : state === "broken"
                  ? "14 11"
                  : "26 74",
            // Pausing keeps the ring where it was when the wallet said no.
            animationPlayState: state === "broken" ? "paused" : "running",
          }}
          className={cn(
            "[animation:connect-wallet-ring_1.15s_linear_infinite] transition-[stroke-dasharray,stroke] duration-[380ms] ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:[animation-duration:3s]",
            state === "broken" ? "stroke-destructive" : "stroke-foreground",
          )}
        />
      </svg>
    </span>
  );
}

/** The logo in flight, drawn above everything between two measured spots. */
export function TravelingLogo({
  wallet,
  from,
  to,
  landing,
  onDone,
}: {
  wallet?: WalletOption;
  from: Point;
  to: Point;
  /** True on the way to the button: a longer trip that arcs. */
  landing: boolean;
  onDone: () => void;
}) {
  return (
    <motion.span
      aria-hidden="true"
      initial={from}
      animate={to}
      transition={
        landing
          ? {
              duration: 0.56,
              ease: [0.6, 0, 0.15, 1],
              // Rising a little ahead of the sideways move bends the path.
              y: { duration: 0.5, ease: [0.4, 0, 0.1, 1] },
            }
          : { type: "spring", bounce: 0, duration: 0.45 }
      }
      onAnimationComplete={onDone}
      style={{ width: LOGO_SIZE, height: LOGO_SIZE }}
      className="pointer-events-none fixed top-0 left-0 z-[60] origin-top-left"
    >
      <WalletLogo wallet={wallet} className="size-full text-2xl" />
    </motion.span>
  );
}

export function QrCode({ uri }: { uri?: string }) {
  const [code, setCode] = useState<{
    uri: string;
    size: number;
    path: string;
  }>();

  useEffect(() => {
    if (!uri) return;
    let current = true;
    // Loaded here so the button never carries the QR library.
    void import("qrcode").then(({ create }) => {
      if (!current) return;
      const { modules } = create(uri, { errorCorrectionLevel: "M" });
      let path = "";
      for (let row = 0; row < modules.size; row += 1)
        for (let col = 0; col < modules.size; col += 1)
          if (modules.get(row, col)) path += `M${col} ${row}h1v1h-1z`;
      setCode({ uri, size: modules.size, path });
    });
    return () => {
      current = false;
    };
  }, [uri]);

  const ready = code && code.uri === uri;
  return (
    // White in both themes: phone cameras need the contrast.
    <div className="border-border size-[204px] rounded-[20px] border bg-white p-3">
      {ready ? (
        <svg
          viewBox={`0 0 ${code.size} ${code.size}`}
          shapeRendering="crispEdges"
          role="img"
          aria-label="QR code to connect a phone wallet"
          className="animate-in fade-in-0 size-full duration-200"
        >
          <path d={code.path} fill="#0a0a0a" />
        </svg>
      ) : (
        <div
          role="status"
          aria-label="Loading QR code"
          className="size-full animate-pulse rounded-xl bg-black/8 motion-reduce:animate-none"
        />
      )}
    </div>
  );
}

/** Eases the element to its new width when `content` changes. */
export function useWidthTransition(
  ref: RefObject<HTMLElement | null>,
  content: string,
  disabled: boolean,
) {
  const width = useRef<number>(undefined);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const from = width.current;
    const to = element.offsetWidth;
    width.current = to;
    if (disabled || from === undefined || from === to) return;
    const animation = element.animate(
      [{ width: `${from}px` }, { width: `${to}px` }],
      { duration: 320, easing: "cubic-bezier(0.32, 0.72, 0, 1)" },
    );
    return () => animation.cancel();
  }, [ref, content, disabled]);
}
