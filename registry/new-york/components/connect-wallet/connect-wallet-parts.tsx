"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type RefObject,
} from "react";
import { Copy } from "lucide-react";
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
  /** Link that opens a page inside this wallet's phone app. */
  appLink?: (page: string) => string;
};

export type WalletLogin = {
  id: string;
  label: string;
  /** Image URL or data URI. */
  icon?: string;
  /** A one-color logo. It takes the text color. */
  mono?: boolean;
  /** Opens the provider's own login. */
  onSelect: () => void;
};

export type WalletNetwork = {
  id: string;
  name: string;
  /** Image URL or data URI. The first letter shows without one. */
  icon?: string;
};

/** Login by a code sent to an email address. */
export type WalletEmail = {
  step: "idle" | "sending" | "code" | "checking";
  error?: string;
  /** Where the code went. */
  address?: string;
  send: (address: string) => void;
  verify: (code: string) => void;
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
  /** The visitor's name, like "maya.eth". Shown instead of the short address. */
  displayName?: string;
  /** Their picture. The wallet's logo shows until it has loaded, and if it cannot load. */
  avatar?: string;
  /** Formatted balance, like "1.284 ETH". */
  balance?: string;
  /** Network the wallet is on. */
  network?: string;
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
  /** The networks to choose from, and the one the wallet is on. */
  networks?: WalletNetwork[];
  networkId?: string;
  /** Without an ID it goes to the network the app needs. */
  switchNetwork?: (id?: string) => Promise<unknown>;
  /** `connect` also works while connected, and replaces the wallet. */
  canSwitchWallet?: boolean;
  /** Phone wallets: `start` asks the provider for a code, then `uri` is set. */
  qr?: { uri?: string; start: () => void };
  /** Where the "I don’t have a wallet" link goes. */
  newWalletUrl?: string;
  /** Shows the email login. */
  email?: WalletEmail;
  /** Other ways in, like Google. */
  logins?: WalletLogin[];
};

/**
 * A transaction your app sent. The UI only shows it: your app sends it, watches
 * it and passes the latest status.
 */
export type WalletTransaction = {
  /** Waiting for approval in the wallet, waiting for the network, or over. */
  status: "confirm" | "pending" | "success" | "error";
  /** What it does, like "Send 0.05 ETH". */
  title: string;
  /** A second line, like "to maya.eth". */
  detail?: string;
  explorerUrl?: string;
  error?: { rejected?: boolean; message?: string };
  /** When it was sent, from `Date.now()`. */
  sentAt?: number;
  /** Sends it again after an error. */
  retry?: () => void;
  /** Set when the app first needs permission to use a token, as before a swap. */
  allow?: {
    /** Like "USDC". */
    token: string;
    /** Like "100". */
    amount: string;
    step: "checking" | "asking" | "done";
  };
  /** Called when the visitor is done with it. Clear the transaction here. */
  dismiss: () => void;
};

/** One line of the recent activity in the wallet details. */
export type WalletActivity = {
  id: string;
  title: string;
  detail?: string;
  status: "pending" | "success" | "error";
  explorerUrl?: string;
  /** From `Date.now()`. */
  sentAt: number;
};

export function shortAddress(address: string) {
  return address.length > 12
    ? `${address.slice(0, 6)}…${address.slice(-4)}`
    : address;
}

type IconFit = "tile" | "bare" | "unknown";
const iconFits = new Map<string, IconFit>();

/**
 * Some wallets send a finished tile, others only a drawing with nothing behind
 * it. A tile is solid at the middle of all four edges.
 */
function readIconFit(image: HTMLImageElement): IconFit {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 32;
    const context = canvas.getContext("2d")!;
    context.drawImage(image, 0, 0, 32, 32);
    const edges = [
      [16, 2],
      [16, 29],
      [2, 16],
      [29, 16],
    ];
    return edges.every(
      ([x, y]) => context.getImageData(x, y, 1, 1).data[3] > 200,
    )
      ? "tile"
      : "bare";
  } catch {
    // An icon from another site can be shown but not read.
    return "unknown";
  }
}

export function WalletLogo({
  wallet,
  className,
}: {
  wallet?: WalletOption;
  className?: string;
}) {
  const [failedIcon, setFailedIcon] = useState<string>();
  const [, setLoadedIcon] = useState<string>();
  const icon = wallet?.icon;
  const shown = icon && icon !== failedIcon;
  const fit = shown ? iconFits.get(icon) : undefined;
  const measure = (image: HTMLImageElement | null) => {
    if (!icon || !image?.complete || !image.naturalWidth) return;
    if (!iconFits.has(icon)) iconFits.set(icon, readIconFit(image));
    setLoadedIcon(icon);
  };
  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative grid shrink-0 place-items-center overflow-hidden rounded-[var(--cw-logo-radius,28%)] font-semibold",
        // One even hairline, so a white tile keeps its shape on white.
        "after:absolute after:inset-0 after:rounded-[inherit] after:inset-ring after:inset-ring-(--cw-ink)/10",
        // Nothing behind a finished tile: it would show through at the corners.
        !shown
          ? "bg-(--cw-tint) text-(--cw-ink)/65"
          : fit !== "tile" && "bg-white",
        className,
      )}
    >
      {shown ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={icon}
          ref={measure}
          src={icon}
          alt=""
          draggable={false}
          onLoad={(event) => measure(event.currentTarget)}
          onError={() => setFailedIcon(icon)}
          className={cn(
            "size-full",
            fit === "bare" ? "object-contain p-[15%]" : "object-cover",
          )}
        />
      ) : (
        wallet?.name.charAt(0).toUpperCase()
      )}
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
    <div className="aspect-square w-full rounded-[calc(var(--cw-radius)*0.625)] bg-white p-6 shadow-[0_12px_32px_-16px_rgb(0_0_0/0.35)]">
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
          className="size-full animate-pulse rounded-[calc(var(--cw-radius)*0.375)] bg-black/8 motion-reduce:animate-none"
        />
      )}
    </div>
  );
}

export function useCopy() {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  useEffect(() => {
    if (state === "idle") return;
    const timer = setTimeout(() => setState("idle"), 1600);
    return () => clearTimeout(timer);
  }, [state]);
  const copy = async (text: string) => {
    try {
      // There is no clipboard at all on a plain http page.
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("failed");
    }
  };
  return [state, copy] as const;
}

// A touch of blur makes two shapes read as one that changes.
const SWAP =
  "transition-[scale,opacity,filter] duration-250 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-opacity";
const SWAPPED_OUT = "opacity-0 blur-[2px] motion-safe:scale-[0.8]";

/** The copy icon softens away while a check draws itself in its place. */
export function CopyIcon({ copied }: { copied: boolean }) {
  return (
    <span aria-hidden="true" className="grid *:[grid-area:1/1]">
      <Copy className={cn(SWAP, copied && SWAPPED_OUT)} />
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.25"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={cn(SWAP, !copied && SWAPPED_OUT)}
      >
        <path
          d="m4 12.5 5 5L20 6.5"
          pathLength="1"
          strokeDasharray="1"
          className={cn(
            "ease-[cubic-bezier(0.23,1,0.32,1)] motion-safe:transition-[stroke-dashoffset]",
            copied
              ? "delay-75 duration-350 [stroke-dashoffset:0]"
              : // Rewinds once the check has faded out.
                "delay-250 duration-0 [stroke-dashoffset:1]",
          )}
        />
      </svg>
    </span>
  );
}

export function CopyLabel({
  state,
  children,
}: {
  state: "idle" | "copied" | "failed";
  children: string;
}) {
  const labels = { idle: children, copied: "Copied", failed: "Couldn’t copy" };
  return (
    <>
      <CopyIcon copied={state === "copied"} />
      {/* Stacked, so the button's content keeps its place while they swap. */}
      <span aria-hidden="true" className="grid *:[grid-area:1/1]">
        {(["idle", "copied", "failed"] as const).map((key) => (
          <span
            key={key}
            className={cn(
              SWAP,
              key !== state && SWAPPED_OUT,
              // Rare and long: it must not push the others off center.
              key === "failed" && "w-0 whitespace-nowrap",
            )}
          >
            {labels[key]}
          </span>
        ))}
      </span>
      <span aria-live="polite" className="sr-only">
        {labels[state]}
      </span>
    </>
  );
}

export function useMedia(query: string) {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** True once `active` has lasted for `ms`, counted from `since` when given. */
export function useLate(active: boolean, ms: number, since?: number) {
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!active) return;
    const waited = since ? Date.now() - since : 0;
    const timer = setTimeout(() => setLate(true), Math.max(0, ms - waited));
    return () => {
      clearTimeout(timer);
      setLate(false);
    };
  }, [active, ms, since]);
  return late;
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

/** Height of an element's content, kept up to date. */
export function useHeight() {
  const [height, setHeight] = useState(0);
  const ref = useCallback((element: HTMLElement | null) => {
    if (!element) return;
    const measure = () => setHeight(element.offsetHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [height, ref] as const;
}

/** Scrolls without a scrollbar. A soft edge shows while there is more below. */
export function ScrollFade({ children }: { children: ReactNode }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  const check = useCallback(() => {
    const box = boxRef.current;
    if (box) setMore(box.scrollHeight - box.scrollTop - box.clientHeight > 8);
  }, []);
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    // The pop-up and the list can both change height.
    const observer = new ResizeObserver(check);
    observer.observe(box);
    if (box.firstElementChild) observer.observe(box.firstElementChild);
    return () => observer.disconnect();
  }, [check]);
  return (
    <>
      <div
        ref={boxRef}
        onScroll={check}
        className="min-h-0 flex-1 [scrollbar-width:none] overflow-y-auto overscroll-contain [&::-webkit-scrollbar]:hidden"
      >
        {children}
      </div>
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-linear-to-t from-(--cw-paper) to-transparent transition-opacity duration-200 ease-out",
          !more && "opacity-0",
        )}
      />
    </>
  );
}
