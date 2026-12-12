"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import {
  AnimatePresence,
  motion,
  useIsPresent,
  type HTMLMotionProps,
} from "motion/react";
import {
  ArrowDown,
  ArrowDownLeft,
  ArrowDownUp,
  ArrowLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  History,
  Mail,
  AtSign,
  Loader2,
  Plus,
  QrCode as QrCodeIcon,
  Settings,
  Trash2,
  Wallet,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { create as createQrCode } from "qrcode";
import { PixelButton } from "@/components/ui/pixel-button";
import { cn } from "@/lib/utils";

export type WalletNetwork = {
  id: string;
  name: string;
  logo?: string;
  kind?: "evm" | "solana";
};

export type WalletToken = {
  symbol: string;
  name?: string;
  logo?: string;
  balance: number;
  usdValue: number;
  price?: number;
  /** Percent. */
  change24h?: number;
  network?: WalletNetwork;
  /** The network's own coin; hides the network badge. */
  native?: boolean;
};

export type WalletAccount = {
  id: string;
  network: WalletNetwork;
  address: string;
  tokens: WalletToken[];
  status?: "ready" | "creating" | "failed";
};

export type AccountIdentity = {
  label: string;
  method: "google" | "email" | "apple" | "x" | "wallet";
  avatarUrl?: string;
};

export type SendDraft = {
  from: WalletAccount;
  token: WalletToken;
  amount: number;
  to: string;
};

export type SendResult = {
  explorerUrl?: string;
};

export type FundOption = {
  id: string;
  token: { symbol: string; logo?: string };
  network: WalletNetwork;
  address: string;
  fee?: string;
  eta?: string;
  minimum?: string;
};

export type EmbeddedWalletProps = {
  identity: AccountIdentity;
  mainWallet: WalletAccount;
  embeddedWallets?: WalletAccount[];
  change24h?: { usd: number; percent: number };
  fundOptions?: FundOption[];
  fundStatus?: "idle" | "watching" | "received";
  onFundOptionChange?: (option: FundOption) => void;
  onBuy?: () => void;
  onFund?: () => void;
  onSwap?: () => void;
  onSend?: (draft: SendDraft) => Promise<SendResult | void>;
  /** Returns a formatted fee, like "$0.002". */
  estimateFee?: (draft: SendDraft) => Promise<string>;
  /** App name or logo; shows "Network fee sponsored by {feeSponsor}". */
  feeSponsor?: ReactNode;
  onBridge?: () => void;
  onCreateEmbeddedWallets?: () => void;
  onRetryWallet?: (w: WalletAccount) => void;
  onActivity?: () => void;
  onSettings?: () => void;
  onClose?: () => void;
  onSwitchAccount?: () => void;
  className?: string;
};

const usdFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

const menuItem =
  "hover:bg-muted focus-visible:ring-ring flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none";

// PixelButton takes the theme's --primary, so it follows the host app's brand.
const primaryButton =
  "h-12 w-full px-6 text-[15px] transition-[box-shadow,opacity] disabled:pointer-events-none disabled:opacity-40";

// Inner cards are background/70 over the card; rings on them match that blend.
const surfaceRing =
  "ring-[color-mix(in_oklab,var(--background)_70%,var(--card))] dark:ring-[color-mix(in_oklab,white_4%,var(--card))]";

// Section headings read as sentence case; the total beside them is real data,
// so it gets the same size and near-full contrast, not a faint caption.
const sectionLabel =
  "text-foreground flex items-center gap-1.5 text-[13px] font-semibold";
// Network or count beside a heading, as a small badge instead of a "·".
const sectionBadge =
  "bg-muted text-muted-foreground rounded-full px-1.5 py-px text-[11px] font-medium tabular-nums dark:bg-white/[0.08]";
const sectionTotal = "text-foreground/80 text-[13px] font-medium tabular-nums";

// Small pill actions inside cards (Max, Paste), as in Swap Panel.
const chip =
  "border-border/60 bg-card hover:bg-background focus-visible:ring-ring shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-[transform,background-color] duration-150 ease-out focus-visible:ring-2 focus-visible:outline-none active:scale-[0.97] dark:border-white/[0.08] dark:bg-white/[0.06] dark:hover:bg-white/10";

// Each action hints at where it goes on hover: funds come in, sends leave
// up and out, receives arrive down and in, swaps flip.
const tileHint: Record<string, string> = {
  fund: "group-hover:rotate-90",
  send: "group-hover:translate-x-[2px] group-hover:-translate-y-[2px]",
  receive: "group-hover:-translate-x-[2px] group-hover:translate-y-[2px]",
  swap: "group-hover:rotate-180",
};

const boxLabel =
  "text-muted-foreground text-[11px] font-medium tracking-[0.14em] uppercase";

const surfaceBorder = "border-border/60 border dark:border-white/[0.06]";

// Native coin kept back on Max so the send can still pay its network fee.
const FEE_RESERVE = { solana: 0.001, evm: 0.0001 } as const;

function formatUsd(value: number) {
  return usdFormatter.format(value);
}

function formatAmount(value: number) {
  return value.toLocaleString("en-US", { maximumFractionDigits: 6 });
}

function formatPercent(value: number) {
  return `${Math.abs(value).toFixed(2)}%`;
}

function shortAddress(address: string) {
  const prefix = address.startsWith("0x") ? "0x" : "";
  const body = prefix ? address.slice(2) : address;
  return `${prefix}${body.slice(0, 4)}\u2026${body.slice(-4)}`;
}

// How far the nearest scroll area must move to show `element` in full,
// never past the element's own top.
function revealDistance(element: HTMLElement) {
  const scroller = element.closest<HTMLElement>(".overflow-y-auto");
  if (!scroller) return { scroller: null, distance: 0 };
  const box = element.getBoundingClientRect();
  const area = scroller.getBoundingClientRect();
  const below = box.bottom - area.bottom + 12;
  return {
    scroller,
    distance: below > 0 ? Math.min(below, box.top - area.top) : 0,
  };
}

// While a panel grows, ease the list toward showing it every frame: it moves
// with the expansion as one motion, with no snap and no second scroll after.
function followReveal(element: HTMLElement, reducedMotion: boolean) {
  const start = performance.now();
  const step = () => {
    const { scroller, distance } = revealDistance(element);
    if (!scroller) return;
    if (distance > 0.5)
      scroller.scrollTop += reducedMotion
        ? distance
        : Math.max(1, distance * 0.3);
    const elapsed = performance.now() - start;
    // Run through the 300ms panel transition, then until settled (cap 700ms).
    if (elapsed < 320 || (distance > 0.5 && elapsed < 700))
      requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

const reducedMotionQuery = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia(reducedMotionQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

// Server and hydration render as "no preference", so markup always matches.
function usePrefersReducedMotion() {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(reducedMotionQuery).matches,
    () => false,
  );
}

function walletTotal(wallet: WalletAccount) {
  return wallet.tokens.reduce((sum, token) => sum + token.usdValue, 0);
}

function tokenPrice(token: WalletToken) {
  if (token.price != null) return token.price;
  return token.balance > 0 ? token.usdValue / token.balance : 0;
}

// Rounds down to six places, so a filled Max never exceeds the limit.
function floorAmount(value: number) {
  return String(Math.floor(value * 1e6 + 1e-9) / 1e6);
}

function trimNumber(value: number) {
  return String(Number(value.toFixed(6)));
}

// Returns null for anything that is not a plain decimal with up to six
// places, so the field keeps its last valid value instead of guessing.
function sanitizeAmount(value: string) {
  const cleaned = value.replace(/[,\s]/g, "");
  return /^\d*(\.\d{0,6})?$/.test(cleaned) ? cleaned : null;
}

const BASE58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

// Decoded byte length of a base58 string, or -1 if it is not base58.
function base58Length(value: string) {
  const bytes: number[] = [];
  for (const char of value) {
    let carry = BASE58.indexOf(char);
    if (carry === -1) return -1;
    for (let i = 0; i < bytes.length; i += 1) {
      carry += bytes[i] * 58;
      bytes[i] = carry & 0xff;
      carry >>= 8;
    }
    while (carry > 0) {
      bytes.push(carry & 0xff);
      carry >>= 8;
    }
  }
  let zeros = 0;
  while (value[zeros] === "1") zeros += 1;
  return bytes.length + zeros;
}

// A network without a kind is treated as EVM, as the fee reserve does.
function isValidAddress(address: string, kind?: "evm" | "solana") {
  if (!address) return false;
  if (kind === "solana")
    return (
      /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address) &&
      base58Length(address) === 32
    );
  return /^0x[0-9a-fA-F]{40}$/.test(address);
}

function addressGradient(address: string) {
  let hash = 0;
  for (let i = 0; i < address.length; i += 1) {
    hash = (hash * 31 + address.charCodeAt(i)) >>> 0;
  }
  return `linear-gradient(135deg, oklch(0.75 0.14 ${hash % 360}), oklch(0.6 0.16 ${(hash * 7 + 120) % 360}))`;
}

function changeTone(value: number) {
  if (value === 0) return "text-muted-foreground";
  return value < 0
    ? "text-red-600 dark:text-red-400"
    : "text-emerald-600 dark:text-emerald-400";
}

function signFor(value: number) {
  if (value === 0) return "";
  return value < 0 ? "\u2212" : "+";
}

function TokenLogo({
  symbol,
  logo,
  className,
}: {
  symbol: string;
  logo?: string;
  className?: string;
}) {
  const [failedLogo, setFailedLogo] = useState<string | null>(null);

  if (!logo || failedLogo === logo) {
    return (
      <span
        aria-hidden
        className={cn(
          "bg-muted text-muted-foreground grid shrink-0 place-items-center rounded-full text-[11px] font-semibold",
          className,
        )}
      >
        {symbol.charAt(0).toUpperCase()}
      </span>
    );
  }

  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={logo}
        alt=""
        draggable={false}
        onError={() => setFailedLogo(logo)}
        className={cn("bg-muted shrink-0 rounded-full object-cover", className)}
      />
    </>
  );
}

// One token in a balance list: logo, symbol, price and 24h change, then
// USD value over balance. `showNetwork` adds the chain badge to the logo.
function TokenRow({
  token,
  showNetwork = false,
  logoClassName,
  className,
}: {
  token: WalletToken;
  showNetwork?: boolean;
  logoClassName: string;
  className: string;
}) {
  const change = token.change24h;
  return (
    <li className={cn("flex items-center gap-3", className)}>
      <div className="relative shrink-0">
        <TokenLogo
          symbol={token.symbol}
          logo={token.logo}
          className={logoClassName}
        />
        {showNetwork && token.network && !token.native ? (
          <NetworkLogo
            network={token.network}
            className={cn(
              "absolute -right-0.5 -bottom-0.5 size-4 ring-2",
              surfaceRing,
            )}
          />
        ) : null}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{token.symbol}</p>
        {token.price != null || change != null ? (
          <p className="text-muted-foreground mt-0.5 text-xs">
            {token.price != null ? <span>{formatUsd(token.price)}</span> : null}
            {token.price != null && change != null ? (
              <span>{" \u00b7 "}</span>
            ) : null}
            {change != null ? (
              <span className={changeTone(change)}>
                {signFor(change)}
                {formatPercent(change)}
              </span>
            ) : null}
          </p>
        ) : null}
      </div>
      <div className="shrink-0 text-right">
        <p className="text-sm font-medium tabular-nums">
          {formatUsd(token.usdValue)}
        </p>
        <p className="text-muted-foreground mt-0.5 text-xs tabular-nums">
          {formatAmount(token.balance)} {token.symbol}
        </p>
      </div>
    </li>
  );
}

function NetworkLogo({
  network,
  className,
}: {
  network: WalletNetwork;
  className?: string;
}) {
  return (
    <TokenLogo
      symbol={network.name}
      logo={network.logo}
      className={className}
    />
  );
}

function QrCard({
  value,
  size,
  network,
}: {
  value: string;
  size: number;
  network: WalletNetwork;
}) {
  // One path for the whole code: ~800 rects become a single DOM node.
  const { count, path } = useMemo(() => {
    if (!value) return { count: 0, path: "" };
    const { modules } = createQrCode(value, { errorCorrectionLevel: "H" });
    let d = "";
    for (let row = 0; row < modules.size; row += 1) {
      for (let col = 0; col < modules.size; col += 1) {
        if (modules.get(row, col)) d += `M${col} ${row}h1v1h-1z`;
      }
    }
    return { count: modules.size, path: d };
  }, [value]);
  const quietZone = 1;
  const total = count + quietZone * 2;

  return (
    <div className="rounded-2xl bg-white p-3">
      <div className="relative" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          viewBox={`${-quietZone} ${-quietZone} ${total} ${total}`}
          shapeRendering="crispEdges"
          role="img"
          aria-label={`QR code for ${network.name} address`}
        >
          <path d={path} fill="#0a0a0a" />
        </svg>
        <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white p-1">
          <NetworkLogo network={network} className="size-8" />
        </span>
      </div>
    </div>
  );
}

function AddressAvatar({
  address,
  className,
}: {
  address: string;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn("shrink-0 rounded-full", className)}
      style={{ background: addressGradient(address) }}
    />
  );
}

function useCopied(address: string) {
  // Keyed to the copied address, so switching address drops the tick.
  const [copiedFor, setCopiedFor] = useState<string | null>(null);
  const copied = address !== "" && copiedFor === address;

  useEffect(() => {
    if (copiedFor === null) return;
    const timer = window.setTimeout(() => setCopiedFor(null), 1500);
    return () => window.clearTimeout(timer);
  }, [copiedFor]);

  async function copy() {
    if (!address) return;
    try {
      await navigator.clipboard.writeText(address);
      setCopiedFor(address);
    } catch {
      // Clipboard access can be denied; leave the button unchanged.
    }
  }

  return { copied, copy };
}

// Crossfades Copy into Check so the swap reads as one icon changing.
function CopyIcon({
  copied,
  className,
}: {
  copied: boolean;
  className: string;
}) {
  const icon =
    "[grid-area:1/1] transition-[opacity,scale,filter] duration-150 ease-out motion-reduce:transition-opacity";
  const hidden =
    "scale-50 opacity-0 blur-[2px] motion-reduce:scale-100 motion-reduce:blur-none";
  return (
    <span aria-hidden className="grid place-items-center">
      <Copy className={cn(icon, className, copied && hidden)} />
      <Check className={cn(icon, className, !copied && hidden)} />
    </span>
  );
}

function CopyButton({
  address,
  network,
}: {
  address: string;
  network: string;
}) {
  const { copied, copy } = useCopied(address);

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={`Copy ${network} address`}
      title="Copy address"
      className="text-muted-foreground hover:text-foreground hover:bg-muted focus-visible:ring-ring grid size-6 shrink-0 place-items-center rounded-full transition-colors focus-visible:ring-2 focus-visible:outline-none"
    >
      <CopyIcon copied={copied} className="size-3.5" />
      <span className="sr-only" aria-live="polite">
        {copied ? "Copied" : ""}
      </span>
    </button>
  );
}

// Crossfades a button label when its state changes; exit is quicker than enter.
function SwapLabel({
  id,
  reducedMotion,
  children,
}: {
  id: string;
  reducedMotion: boolean;
  children: ReactNode;
}) {
  const shift = reducedMotion ? 0 : 6;
  const blur = reducedMotion ? "blur(0px)" : "blur(2px)";
  return (
    <AnimatePresence mode="popLayout" initial={false}>
      <motion.span
        key={id}
        initial={{ opacity: 0, y: shift, filter: blur }}
        animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
        exit={{
          opacity: 0,
          y: -shift,
          filter: blur,
          transition: { type: "spring", bounce: 0, duration: 0.15 },
        }}
        transition={{ type: "spring", bounce: 0, duration: 0.25 }}
        className="inline-flex items-center gap-2 whitespace-nowrap"
      >
        {children}
      </motion.span>
    </AnimatePresence>
  );
}

function PrimaryCopyButton({
  address,
  reducedMotion,
}: {
  address: string;
  reducedMotion: boolean;
}) {
  const { copied, copy } = useCopied(address);

  return (
    <PixelButton onClick={copy} className={primaryButton}>
      <span className="inline-flex items-center gap-2">
        <CopyIcon copied={copied} className="size-4" />
        <SwapLabel id={String(copied)} reducedMotion={reducedMotion}>
          {copied ? "Copied" : "Copy address"}
        </SwapLabel>
      </span>
      <span className="sr-only" aria-live="polite">
        {copied ? "Address copied" : ""}
      </span>
    </PixelButton>
  );
}

const METHOD_LABEL: Record<AccountIdentity["method"], string> = {
  google: "Google",
  email: "email",
  apple: "Apple",
  x: "X",
  wallet: "wallet",
};

function MethodMark({ method }: { method: AccountIdentity["method"] }) {
  if (method === "google") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden className="size-3.5 shrink-0">
        <path
          fill="#4285F4"
          d="M23.5 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.56-5.17 3.56-8.81z"
        />
        <path
          fill="#34A853"
          d="M12 24c3.24 0 5.96-1.07 7.94-2.91l-3.88-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.28v3.1A12 12 0 0 0 12 24z"
        />
        <path
          fill="#FBBC05"
          d="M5.29 14.29a7.2 7.2 0 0 1 0-4.58v-3.1H1.28a12 12 0 0 0 0 10.78l4.01-3.1z"
        />
        <path
          fill="#EA4335"
          d="M12 4.77c1.76 0 3.34.61 4.59 1.8l3.44-3.44A11.96 11.96 0 0 0 12 0 12 12 0 0 0 1.28 6.61l4.01 3.1C6.23 6.88 8.88 4.77 12 4.77z"
        />
      </svg>
    );
  }
  const Icon =
    method === "email" ? Mail : method === "wallet" ? Wallet : AtSign;
  return (
    <Icon
      aria-hidden
      className="text-muted-foreground size-3.5 shrink-0"
      strokeWidth={2}
    />
  );
}

// A page leaving under AnimatePresence stays visible but takes no input.
function Page(props: HTMLMotionProps<"div">) {
  const isPresent = useIsPresent();
  return <motion.div {...props} inert={!isPresent} />;
}

function HeaderIconButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="text-foreground/70 hover:text-foreground hover:bg-background focus-visible:ring-ring grid size-9 place-items-center rounded-full transition-[transform,background-color,color] duration-100 ease-out focus-visible:ring-2 focus-visible:outline-none active:scale-[0.92] disabled:pointer-events-none disabled:opacity-40 dark:hover:bg-white/[0.08]"
    >
      {children}
    </button>
  );
}

function MenuPanel({
  reducedMotion,
  className,
  children,
}: {
  reducedMotion: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <motion.div
      // Drops out of its trigger: a short slide makes the open readable.
      initial={{
        opacity: 0,
        scale: reducedMotion ? 1 : 0.96,
        y: reducedMotion ? 0 : -8,
      }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{
        opacity: 0,
        scale: reducedMotion ? 1 : 0.96,
        y: reducedMotion ? 0 : -4,
        transition: { type: "spring", bounce: 0, duration: 0.15 },
      }}
      transition={{
        type: "spring",
        bounce: 0,
        duration: reducedMotion ? 0.15 : 0.24,
      }}
      className={cn(
        "bg-card ring-border/60 absolute top-full z-20 mt-1 origin-top rounded-2xl p-1 shadow-lg ring-1",
        className,
      )}
    >
      {children}
    </motion.div>
  );
}

function RollingNumber({
  value,
  reducedMotion,
}: {
  value: string;
  reducedMotion: boolean;
}) {
  if (reducedMotion) return <>{value}</>;
  const chars = value.split("");
  const spring = { type: "spring", bounce: 0, duration: 0.4 } as const;
  const enter = { opacity: 0, y: "0.35em", filter: "blur(4px)" };
  const exit = { opacity: 0, y: "-0.35em", filter: "blur(4px)" };
  return (
    <span className="inline-flex">
      <span className="sr-only">{value}</span>
      <span aria-hidden className="inline-flex">
        <AnimatePresence mode="popLayout" initial={false}>
          {chars.map((char, i) => {
            const key = chars.length - i;
            if (!/\d/.test(char)) {
              return (
                <motion.span
                  key={key}
                  layout
                  initial={enter}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  exit={exit}
                  transition={spring}
                  className="inline-block"
                >
                  {char}
                </motion.span>
              );
            }
            return (
              <motion.span
                key={key}
                layout
                initial={enter}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={exit}
                transition={spring}
                className="relative inline-block overflow-hidden"
              >
                <span className="invisible">{char}</span>
                <motion.span
                  initial={false}
                  animate={{ y: `${-Number(char) * 10}%` }}
                  transition={{ type: "spring", bounce: 0, duration: 0.55 }}
                  className="absolute inset-x-0 top-0 flex flex-col"
                >
                  {Array.from({ length: 10 }, (_, d) => (
                    <span key={d} className="text-center">
                      {d}
                    </span>
                  ))}
                </motion.span>
              </motion.span>
            );
          })}
        </AnimatePresence>
      </span>
    </span>
  );
}

export function EmbeddedWallet({
  identity,
  mainWallet,
  embeddedWallets,
  change24h,
  fundOptions,
  fundStatus,
  onFundOptionChange,
  onBuy,
  onFund,
  onSwap,
  onSend,
  estimateFee,
  feeSponsor,
  onBridge,
  onCreateEmbeddedWallets,
  onRetryWallet,
  onActivity,
  onSettings,
  onClose,
  onSwitchAccount,
  className,
}: EmbeddedWalletProps) {
  const embedded = embeddedWallets ?? [];
  const reducedMotion = usePrefersReducedMotion();
  const receivable = [
    mainWallet,
    ...embedded.filter(
      (wallet) => wallet.status === undefined || wallet.status === "ready",
    ),
  ];
  const fundEnabled = (fundOptions?.length ?? 0) > 0 || onFund !== undefined;

  const totalUsd =
    walletTotal(mainWallet) +
    embedded.reduce((sum, wallet) => sum + walletTotal(wallet), 0);

  const sortedTokens = [...mainWallet.tokens].sort(
    (a, b) => b.usdValue - a.usdValue,
  );

  const mainEmpty = mainWallet.tokens.every((token) => token.balance === 0);

  const [view, setView] = useState<"home" | "send" | "receive" | "fund">(
    "home",
  );
  const [sendStep, setSendStep] = useState<
    "form" | "review" | "sending" | "done"
  >("form");
  const [dir, setDir] = useState<1 | -1>(1);
  const [fromId, setFromId] = useState(mainWallet.id);
  const [tokenSymbol, setTokenSymbol] = useState<string | null>(null);
  const [amountText, setAmountText] = useState("");
  const [inputMode, setInputMode] = useState<"token" | "usd">("token");
  const [recipient, setRecipient] = useState("");
  const [recipientTouched, setRecipientTouched] = useState(false);
  const [openMenu, setOpenMenu] = useState<"from" | "token" | null>(null);
  const [estimate, setEstimate] = useState<{
    key: string;
    value: string | null;
  } | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const [sent, setSent] = useState<{
    amount: number;
    symbol: string;
    to: string;
    explorerUrl?: string;
  } | null>(null);
  const [openWalletIds, setOpenWalletIds] = useState<string[]>([]);
  const [receiveWalletId, setReceiveWalletId] = useState(mainWallet.id);
  const [fundOptionId, setFundOptionId] = useState<string | null>(null);
  const [fundMenuOpen, setFundMenuOpen] = useState(false);
  const [showFundQr, setShowFundQr] = useState(true);
  const submitting = useRef(false);
  const menuTrigger = useRef<HTMLElement | null>(null);
  // The token being sent, shown while the send is in flight.
  const [pending, setPending] = useState<{
    from: WalletAccount;
    to: string;
    token: WalletToken;
    amount: number;
  } | null>(null);
  // Bumped whenever the draft is replaced, so late async results are dropped.
  const draftId = useRef(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const homeScrollRef = useRef<HTMLDivElement>(null);
  // Tile that opened the current page; it gets focus back on return.
  const returnFocus = useRef<string | null>(null);
  const pageKey = view === "send" ? sendStep : view;
  const shownPage = useRef(pageKey);
  const frameRef = useRef<HTMLDivElement>(null);

  const receiveWallet =
    receivable.find((wallet) => wallet.id === receiveWalletId) ?? mainWallet;
  const fundOption =
    fundOptions?.find((option) => option.id === fundOptionId) ??
    fundOptions?.[0];

  const sendable = [
    mainWallet,
    ...embedded.filter(
      (wallet) => wallet.status === undefined || wallet.status === "ready",
    ),
  ];
  const fromWallet =
    sendable.find((wallet) => wallet.id === fromId) ?? mainWallet;
  const sendTokens = fromWallet.tokens.filter((token) => token.balance > 0);
  const token =
    sendTokens.find((item) => item.symbol === tokenSymbol) ??
    (sendStep === "review" || sendStep === "sending"
      ? undefined
      : sendTokens[0]);
  const price = token ? tokenPrice(token) : 0;
  const parsedAmount = Number(amountText) || 0;
  const tokenAmount = token
    ? inputMode === "usd"
      ? price > 0
        ? Number(floorAmount(parsedAmount / price))
        : 0
      : parsedAmount
    : 0;
  const usdAmount = tokenAmount * price;
  const feeReserve =
    token?.native && !feeSponsor
      ? Math.min(token.balance, FEE_RESERVE[fromWallet.network.kind ?? "evm"])
      : 0;
  const maxAmount = token ? token.balance - feeReserve : 0;

  const trimmedRecipient = recipient.trim();
  const recipientIsSelf =
    trimmedRecipient !== "" &&
    // Base58 is case-sensitive; only EVM hex addresses ignore case.
    (fromWallet.network.kind === "solana"
      ? trimmedRecipient === fromWallet.address
      : trimmedRecipient.toLowerCase() === fromWallet.address.toLowerCase());
  const recipientValid = isValidAddress(
    trimmedRecipient,
    fromWallet.network.kind,
  );
  const recipientOk = recipientValid && !recipientIsSelf;
  const recipientError =
    recipientTouched && trimmedRecipient !== "" && !recipientOk
      ? recipientValid
        ? "That's this wallet's own address"
        : `Enter a valid ${fromWallet.network.name} address`
      : null;

  const feeKey = token
    ? `${fromWallet.id}:${token.symbol}:${tokenAmount}:${trimmedRecipient}`
    : null;
  const feeEligible =
    view === "send" &&
    sendStep !== "done" &&
    token !== undefined &&
    tokenAmount > 0 &&
    recipientOk &&
    estimateFee !== undefined;
  const feeValue = !feeEligible
    ? "\u2014"
    : estimate?.key === feeKey
      ? (estimate.value ?? "\u2014")
      : "\u2026";
  const feeLabel =
    feeSponsor && feeValue !== "\u2026" ? (
      <span className="flex items-center gap-1.5">
        {feeValue !== "\u2014" ? (
          <s className="text-muted-foreground">{feeValue}</s>
        ) : null}
        <span className="font-medium text-emerald-600 dark:text-emerald-400">
          Free
        </span>
      </span>
    ) : (
      feeValue
    );

  function resetSend() {
    setSendStep("form");
    setFromId(mainWallet.id);
    setTokenSymbol(null);
    setAmountText("");
    setInputMode("token");
    setRecipient("");
    setRecipientTouched(false);
    setOpenMenu(null);
    setEstimate(null);
    setSendError(null);
    setSent(null);
  }

  function goHome() {
    // Leaving drops the draft; a send still in flight no longer updates it.
    draftId.current += 1;
    submitting.current = false;
    resetSend();
    setDir(-1);
    setView("home");
  }

  useEffect(() => {
    if (!feeEligible || !estimateFee || !token || feeKey === null) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      estimateFee({
        from: fromWallet,
        token,
        amount: tokenAmount,
        to: trimmedRecipient,
      })
        .then((value) => {
          if (!cancelled) setEstimate({ key: feeKey, value });
        })
        .catch(() => {
          if (!cancelled) setEstimate({ key: feeKey, value: null });
        });
    }, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    feeEligible,
    feeKey,
    estimateFee,
    fromWallet,
    token,
    tokenAmount,
    trimmedRecipient,
  ]);

  // Only this panel reacts: the handler sits on its root, not on window.
  function onKeyDown(event: ReactKeyboardEvent) {
    if (event.key !== "Escape") return;
    // On home, Escape closes the host (a modal); elsewhere it steps back.
    if (view === "home") {
      if (!onClose) return;
      event.stopPropagation();
      onClose();
      return;
    }
    event.stopPropagation();
    if (view === "fund" && fundMenuOpen) {
      setFundMenuOpen(false);
      menuTrigger.current?.focus();
      return;
    }
    if (openMenu) {
      setOpenMenu(null);
      menuTrigger.current?.focus();
      return;
    }
    back();
  }

  // Move focus into each new page so keyboard and screen reader users follow it.
  useEffect(() => {
    // Compared, not flagged, so Strict Mode's second run does not count.
    if (shownPage.current === pageKey) return;
    shownPage.current = pageKey;
    const page = rootRef.current?.querySelector<HTMLElement>(
      `[data-page="${pageKey}"]`,
    );
    const target =
      pageKey === "home"
        ? page?.querySelector<HTMLElement>(
            `[data-tile="${returnFocus.current}"]`,
          )
        : page?.querySelector<HTMLElement>("[data-autofocus]");
    (target ?? page?.querySelector<HTMLElement>("button"))?.focus({
      preventScroll: true,
    });
  }, [pageKey]);

  // The root follows the page height; written straight to the DOM so
  // expanding a chain does not re-render the wallet every frame.
  useEffect(() => {
    const frame = frameRef.current;
    const root = rootRef.current;
    if (!frame || !root) return;
    const observer = new ResizeObserver(() => {
      root.style.height = `${frame.offsetHeight + 2}px`;
    });
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  // Ease the height only when the page changes, set before the resize lands.
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || reducedMotion) return;
    root.style.transition = "height 300ms cubic-bezier(0.32, 0.72, 0, 1)";
    const timer = window.setTimeout(() => {
      root.style.transition = "";
    }, 350);
    return () => window.clearTimeout(timer);
  }, [pageKey, reducedMotion]);

  // Fade the bottom edge while the home list has more below the fold.
  // Set on the element directly: scrolling must not re-render the wallet.
  const updateMoreBelow = useCallback(() => {
    const el = homeScrollRef.current;
    if (!el) return;
    el.dataset.more = String(
      el.scrollHeight - el.scrollTop - el.clientHeight > 20,
    );
  }, []);

  useEffect(() => {
    const el = homeScrollRef.current;
    if (view !== "home" || !el) return;
    updateMoreBelow();
    const observer = new ResizeObserver(updateMoreBelow);
    observer.observe(el);
    for (const child of el.children) observer.observe(child);
    return () => observer.disconnect();
  }, [view, updateMoreBelow]);

  function openSend() {
    resetSend();
    setDir(1);
    setView("send");
  }

  function openReceive() {
    setReceiveWalletId(mainWallet.id);
    setDir(1);
    setView("receive");
  }

  function openFund() {
    const first = fundOptions?.[0];
    setFundOptionId(first?.id ?? null);
    setFundMenuOpen(false);
    setShowFundQr(true);
    if (first && onFundOptionChange) onFundOptionChange(first);
    setDir(1);
    setView("fund");
  }

  function selectFundOption(option: FundOption) {
    setFundOptionId(option.id);
    setFundMenuOpen(false);
    onFundOptionChange?.(option);
  }

  function back() {
    setOpenMenu(null);
    if (sendStep === "sending") return;
    if (sendStep === "review") {
      setDir(-1);
      setSendError(null);
      setSendStep("form");
      return;
    }
    goHome();
  }

  function selectFrom(id: string) {
    draftId.current += 1;
    setFromId(id);
    setTokenSymbol(null);
    setAmountText("");
    setRecipient("");
    setRecipientTouched(false);
    setSendError(null);
    setOpenMenu(null);
  }

  function fillMax() {
    if (!token) return;
    setAmountText(
      inputMode === "token"
        ? floorAmount(maxAmount)
        : floorAmount(maxAmount * price),
    );
  }

  function toggleMode() {
    if (!token) return;
    if (inputMode === "token") {
      setAmountText(parsedAmount > 0 ? trimNumber(parsedAmount * price) : "");
      setInputMode("usd");
    } else {
      setAmountText(parsedAmount > 0 ? trimNumber(tokenAmount) : "");
      setInputMode("token");
    }
  }

  async function pasteRecipient() {
    const id = draftId.current;
    try {
      const text = await navigator.clipboard.readText();
      if (id !== draftId.current) return;
      setRecipient(text.trim());
      setRecipientTouched(true);
    } catch {
      // Clipboard access can be denied; leave the input unchanged.
    }
  }

  async function confirmSend() {
    if (!onSend || submitting.current || sendStep !== "review") return;
    // The reviewed wallet must still be there; never send from a fallback.
    if (!sendable.some((wallet) => wallet.id === fromId)) {
      setDir(-1);
      selectFrom(mainWallet.id);
      setSendStep("form");
      return;
    }
    // Balances can change while Review is open; send only what still fits.
    if (
      !token ||
      !recipientOk ||
      tokenAmount <= 0 ||
      tokenAmount > maxAmount + 1e-9
    ) {
      setDir(-1);
      setSendError(null);
      setSendStep("form");
      return;
    }
    const id = draftId.current;
    submitting.current = true;
    setPending({
      from: fromWallet,
      to: trimmedRecipient,
      token,
      amount: tokenAmount,
    });
    setSendError(null);
    setDir(1);
    setSendStep("sending");
    try {
      const result = await onSend({
        from: fromWallet,
        token,
        amount: tokenAmount,
        to: trimmedRecipient,
      });
      if (id !== draftId.current) return;
      setSent({
        amount: tokenAmount,
        symbol: token.symbol,
        to: trimmedRecipient,
        explorerUrl: result?.explorerUrl,
      });
      setSendStep("done");
    } catch (error) {
      if (id !== draftId.current) return;
      setDir(-1);
      setSendStep("review");
      setSendError(
        error instanceof Error && error.message
          ? error.message
          : "Couldn\u2019t send. Try again.",
      );
    } finally {
      if (id === draftId.current) submitting.current = false;
    }
  }

  function walletLabel(wallet: WalletAccount) {
    return wallet.id === mainWallet.id ? "Main wallet" : wallet.network.name;
  }

  const tiles: {
    key: string;
    label: string;
    icon: LucideIcon;
    onClick?: () => void;
    disabled?: boolean;
  }[] = [];

  const nothingToSend = sendable.every((wallet) =>
    wallet.tokens.every((item) => item.balance === 0),
  );

  if (fundEnabled) {
    tiles.push({
      key: "fund",
      label: "Fund",
      icon: Plus,
      onClick: fundOptions?.length ? openFund : onFund,
    });
  }
  if (onSwap) {
    tiles.push({
      key: "swap",
      label: "Swap",
      icon: ArrowDownUp,
      onClick: onSwap,
      disabled: nothingToSend,
    });
  }
  tiles.push({
    key: "send",
    label: "Send",
    icon: ArrowUpRight,
    onClick: onSend ? openSend : undefined,
    disabled: !onSend || nothingToSend,
  });
  tiles.push({
    key: "receive",
    label: "Receive",
    icon: ArrowDownLeft,
    onClick: openReceive,
  });

  const tileCols =
    { 1: "grid-cols-1", 2: "grid-cols-2", 3: "grid-cols-3", 4: "grid-cols-4" }[
      tiles.length
    ] ?? "grid-cols-4";

  const avatar = identity.avatarUrl ? (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={identity.avatarUrl}
        alt=""
        draggable={false}
        className="bg-muted size-9 shrink-0 rounded-full object-cover"
      />
    </>
  ) : (
    <span className="bg-muted grid size-9 shrink-0 place-items-center rounded-full text-sm font-medium dark:bg-white/10">
      {identity.label.charAt(0).toUpperCase()}
    </span>
  );
  const identityChip = (
    <>
      {avatar}
      <span className="flex min-w-0 flex-1 items-center gap-1.5">
        <MethodMark method={identity.method} />
        <span className="sr-only">
          Signed in with {METHOD_LABEL[identity.method]}:
        </span>
        <span className="truncate text-sm font-medium">{identity.label}</span>
      </span>
    </>
  );

  const slideVariants = {
    enter: (direction: number) => ({
      opacity: 0,
      x: reducedMotion ? 0 : direction * 24,
    }),
    center: { opacity: 1, x: 0 },
    exit: (direction: number) => ({
      opacity: 0,
      x: reducedMotion ? 0 : direction * -24,
      transition: {
        type: "spring" as const,
        bounce: 0,
        duration: reducedMotion ? 0.12 : 0.26,
      },
    }),
  };

  const slideTransition = {
    type: "spring",
    bounce: 0,
    duration: reducedMotion ? 0.15 : 0.32,
  } as const;

  const shownLength = amountText.length + (inputMode === "usd" ? 1 : 0);
  const amountSize =
    shownLength <= 7
      ? "text-[40px]"
      : shownLength <= 10
        ? "text-[32px]"
        : "text-[26px]";

  const formLabel =
    !token || tokenAmount <= 0
      ? "Enter an amount"
      : tokenAmount > token.balance + 1e-9
        ? `Insufficient ${token.symbol}`
        : tokenAmount > maxAmount + 1e-9
          ? `Leave ${token.symbol} for the fee`
          : !recipientOk
            ? "Add a recipient"
            : "Review";
  const formDisabled = formLabel !== "Review";

  const fromRow = (
    <div className="relative">
      <button
        type="button"
        onClick={(event) => {
          menuTrigger.current = event.currentTarget;
          setOpenMenu(openMenu === "from" ? null : "from");
        }}
        aria-expanded={openMenu === "from"}
        className="bg-background/70 hover:bg-background focus-visible:ring-ring border-border/60 flex h-11 w-full items-center gap-2 rounded-2xl border px-3 text-sm transition-[transform,background-color] duration-150 ease-out focus-visible:ring-2 focus-visible:outline-none active:scale-[0.97] dark:border-white/[0.06] dark:bg-white/[0.04] dark:hover:bg-white/[0.08]"
      >
        <span className="text-muted-foreground shrink-0 text-xs">From</span>
        <NetworkLogo network={fromWallet.network} className="size-5" />
        <span className="min-w-0 truncate">{walletLabel(fromWallet)}</span>
        <span className="text-muted-foreground shrink-0 font-mono text-xs">
          {shortAddress(fromWallet.address)}
        </span>
        <span className="text-muted-foreground ml-auto shrink-0 text-xs tabular-nums">
          {formatUsd(walletTotal(fromWallet))}
        </span>
        <ChevronDown
          className={cn(
            "text-muted-foreground size-4 shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
            openMenu === "from" && "rotate-180",
          )}
          aria-hidden
        />
      </button>
      <AnimatePresence>
        {openMenu === "from" ? (
          <MenuPanel reducedMotion={reducedMotion} className="inset-x-0">
            {sendable.map((wallet) => (
              <button
                key={wallet.id}
                type="button"
                onClick={() => {
                  selectFrom(wallet.id);
                  menuTrigger.current?.focus();
                }}
                className={menuItem}
              >
                <NetworkLogo network={wallet.network} className="size-7" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">
                    {walletLabel(wallet)}
                  </span>
                  <span className="text-muted-foreground block font-mono text-xs">
                    {shortAddress(wallet.address)}
                  </span>
                </span>
                <span className="shrink-0 text-xs tabular-nums">
                  {formatUsd(walletTotal(wallet))}
                </span>
              </button>
            ))}
          </MenuPanel>
        ) : null}
      </AnimatePresence>
    </div>
  );

  const amountCard = token ? (
    <div className="bg-background/70 border-border/60 rounded-[22px] border p-4 dark:border-white/[0.06] dark:bg-white/[0.04]">
      <div className="flex items-center justify-between">
        <span className={boxLabel}>You send</span>
        <button type="button" onClick={fillMax} className={chip}>
          Max
        </button>
      </div>
      <div className="mt-2 flex items-center gap-3">
        <div className="flex min-w-0 flex-1 items-center">
          {inputMode === "usd" ? (
            <span className={cn("shrink-0 leading-none", amountSize)}>$</span>
          ) : null}
          <input
            value={amountText}
            onChange={(event) => {
              const next = sanitizeAmount(event.target.value);
              if (next !== null) setAmountText(next);
            }}
            inputMode="decimal"
            placeholder="0"
            aria-label="Amount"
            data-autofocus
            className={cn(
              "placeholder:text-muted-foreground/40 min-w-0 flex-1 bg-transparent font-normal tracking-tight tabular-nums outline-none",
              "leading-none",
              amountSize,
            )}
          />
        </div>
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={(event) => {
              menuTrigger.current = event.currentTarget;
              setOpenMenu(openMenu === "token" ? null : "token");
            }}
            aria-expanded={openMenu === "token"}
            aria-label={`Token, ${token.symbol}`}
            className="border-border/60 bg-card hover:bg-background focus-visible:ring-ring flex h-9 items-center gap-2 rounded-full border pr-2 pl-[5px] transition-[transform,background-color] duration-150 ease-out focus-visible:ring-2 focus-visible:outline-none active:scale-[0.97] dark:border-white/[0.08] dark:bg-white/[0.06] dark:hover:bg-white/10"
          >
            <TokenLogo
              symbol={token.symbol}
              logo={token.logo}
              className="size-6"
            />
            <span className="text-sm font-semibold">{token.symbol}</span>
            <ChevronDown
              className={cn(
                "text-muted-foreground size-4 transition-transform duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
                openMenu === "token" && "rotate-180",
              )}
              aria-hidden
            />
          </button>
          <AnimatePresence>
            {openMenu === "token" ? (
              <MenuPanel
                reducedMotion={reducedMotion}
                className="right-0 w-56 origin-top-right"
              >
                {sendTokens.map((item) => (
                  <button
                    key={item.symbol}
                    type="button"
                    onClick={() => {
                      setTokenSymbol(item.symbol);
                      setAmountText("");
                      setOpenMenu(null);
                      menuTrigger.current?.focus();
                    }}
                    className={menuItem}
                  >
                    <TokenLogo
                      symbol={item.symbol}
                      logo={item.logo}
                      className="size-7"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium">
                        {item.symbol}
                      </span>
                      <span className="text-muted-foreground block text-xs tabular-nums">
                        {formatAmount(item.balance)}
                      </span>
                    </span>
                  </button>
                ))}
              </MenuPanel>
            ) : null}
          </AnimatePresence>
        </div>
      </div>
      <div className="text-muted-foreground mt-3 flex items-center justify-between text-xs">
        <button
          type="button"
          onClick={toggleMode}
          className="hover:text-foreground focus-visible:ring-ring flex items-center gap-1 transition-colors focus-visible:ring-2 focus-visible:outline-none"
        >
          <ArrowDownUp className="size-3.5" aria-hidden />
          {inputMode === "token"
            ? `${formatUsd(usdAmount)} USD`
            : `${formatAmount(tokenAmount)} ${token.symbol}`}
        </button>
        <span className="tabular-nums">
          Balance: {formatAmount(token.balance)} {token.symbol}
        </span>
      </div>
    </div>
  ) : (
    <div className="bg-background/70 text-muted-foreground border-border/60 rounded-[22px] border p-6 text-center text-sm dark:border-white/[0.06] dark:bg-white/[0.04]">
      No tokens to send
    </div>
  );

  const formBody = (
    <div className="flex min-h-0 flex-1 [scrollbar-width:none] flex-col gap-2 overflow-y-auto overscroll-contain px-4 pb-3 [&::-webkit-scrollbar]:hidden">
      {sendable.length > 1 ? fromRow : null}
      <div className="relative">
        {amountCard}
        {token ? (
          // Sits centred in the gap between the two cards, as in Swap Panel.
          <span
            aria-hidden
            className="border-border bg-card absolute -bottom-[22px] left-1/2 z-10 grid size-9 -translate-x-1/2 place-items-center rounded-2xl border shadow-sm dark:border-white/10"
          >
            <ArrowDown className="size-4" />
          </span>
        ) : null}
      </div>
      <div className="bg-background/70 border-border/60 rounded-[22px] border p-4 dark:border-white/[0.06] dark:bg-white/[0.04]">
        {recipientOk && recipientTouched ? (
          <div className="flex items-center gap-3">
            <AddressAvatar address={trimmedRecipient} className="size-10" />
            <div className="min-w-0 flex-1">
              <p className="text-muted-foreground text-xs">Unknown recipient</p>
              <p className="truncate font-mono text-sm">
                {shortAddress(trimmedRecipient)}
              </p>
            </div>
            <button
              type="button"
              aria-label="Remove recipient"
              // The input this replaces may have had focus; keep it in the panel.
              autoFocus
              onClick={() => {
                draftId.current += 1;
                setRecipient("");
                setRecipientTouched(false);
              }}
              className="text-muted-foreground hover:text-foreground hover:bg-muted focus-visible:ring-ring grid size-8 shrink-0 place-items-center rounded-full transition-colors focus-visible:ring-2 focus-visible:outline-none"
            >
              <Trash2 className="size-4" aria-hidden />
            </button>
          </div>
        ) : (
          <>
            <span className={boxLabel}>To</span>
            <div className="mt-0.5 flex items-center gap-2">
              <input
                value={recipient}
                onChange={(event) => {
                  draftId.current += 1;
                  setRecipient(event.target.value);
                  setRecipientTouched(false);
                }}
                onBlur={() => setRecipientTouched(true)}
                placeholder={`${fromWallet.network.name} address`}
                spellCheck={false}
                autoComplete="off"
                aria-label={`${fromWallet.network.name} address`}
                className="placeholder:text-muted-foreground/50 h-9 w-full min-w-0 flex-1 bg-transparent font-mono text-base outline-none sm:text-sm"
              />
              <button type="button" onClick={pasteRecipient} className={chip}>
                Paste
              </button>
            </div>
          </>
        )}
      </div>
      {recipientError ? (
        <p className="px-1 text-xs text-red-600 dark:text-red-400">
          {recipientError}
        </p>
      ) : null}
      <div className="bg-background/70 border-border/60 rounded-[22px] border px-4 py-3 text-sm dark:border-white/[0.06] dark:bg-white/[0.04]">
        <div className="flex items-center gap-2 font-medium">
          <Zap className="size-4 text-amber-500" aria-hidden />
          Transaction details
        </div>
        <div className="mt-3 flex items-center justify-between">
          <span className="text-muted-foreground">Network</span>
          <span className="flex items-center gap-1.5">
            <NetworkLogo network={fromWallet.network} className="size-4" />
            {fromWallet.network.name}
          </span>
        </div>
        <div className="mt-3 flex items-center justify-between">
          <span className="text-muted-foreground">Network fee</span>
          <span className="tabular-nums">{feeLabel}</span>
        </div>
        {feeSponsor ? (
          <div className="bg-muted/60 mt-3 flex items-center justify-between rounded-xl px-3 py-2.5 text-xs dark:bg-white/[0.05]">
            <span className="text-muted-foreground">
              Network fee sponsored by
            </span>
            <span>{feeSponsor}</span>
          </div>
        ) : null}
      </div>
    </div>
  );

  // While sending, show exactly what was submitted, whatever balances do.
  const shown =
    sendStep === "sending" && pending
      ? pending
      : token
        ? { from: fromWallet, to: trimmedRecipient, token, amount: tokenAmount }
        : null;
  const reviewToken = shown?.token;
  const reviewFrom = shown?.from ?? fromWallet;
  const reviewTo = shown?.to ?? trimmedRecipient;
  const reviewBody = reviewToken ? (
    <div className="flex min-h-0 flex-1 [scrollbar-width:none] flex-col gap-2 overflow-y-auto overscroll-contain px-4 pb-3 [&::-webkit-scrollbar]:hidden">
      <div className="bg-background/70 border-border/60 flex flex-1 flex-col items-center justify-center rounded-[22px] border p-6 text-center dark:border-white/[0.06] dark:bg-white/[0.04]">
        <TokenLogo
          symbol={reviewToken.symbol}
          logo={reviewToken.logo}
          className="size-12"
        />
        <p className="text-muted-foreground mt-3 text-xs">You send</p>
        <p className="mt-1 text-[32px] leading-tight font-normal tracking-tight tabular-nums">
          {formatAmount(shown?.amount ?? 0)} {reviewToken.symbol}
        </p>
        <p className="text-muted-foreground mt-1 text-sm">
          {"\u2248"} {formatUsd((shown?.amount ?? 0) * tokenPrice(reviewToken))}
        </p>
      </div>
      <div className="bg-background/70 border-border/60 rounded-[22px] border p-4 text-sm dark:border-white/[0.06] dark:bg-white/[0.04]">
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">From</span>
          <span className="flex items-center gap-1.5">
            <NetworkLogo network={reviewFrom.network} className="size-4" />
            <span className="font-mono text-xs">
              {shortAddress(reviewFrom.address)}
            </span>
          </span>
        </div>
        <div className="mt-3 flex items-start justify-between gap-4">
          <span className="text-muted-foreground">To</span>
          <span className="flex min-w-0 items-start gap-1.5">
            <AddressAvatar address={reviewTo} className="size-5 shrink-0" />
            <span className="min-w-0 text-right font-mono text-xs break-all">
              {reviewTo}
            </span>
          </span>
        </div>
        <div className="mt-3 flex items-center justify-between">
          <span className="text-muted-foreground">Network</span>
          <span className="flex items-center gap-1.5">
            <NetworkLogo network={reviewFrom.network} className="size-4" />
            {reviewFrom.network.name}
          </span>
        </div>
        <div className="mt-3 flex items-center justify-between">
          <span className="text-muted-foreground">Network fee</span>
          <span className="tabular-nums">{feeLabel}</span>
        </div>
      </div>
    </div>
  ) : null;

  const pageHeader = (title: string, subtitle?: string) => (
    <div
      className={cn(
        "grid grid-cols-[36px_1fr_36px] items-center px-3",
        // Two lines need more room above, or the title crowds the frame edge.
        subtitle ? "h-16 pt-1.5" : "h-14",
      )}
    >
      <HeaderIconButton label="Back" onClick={back}>
        <ArrowLeft className="size-4" aria-hidden />
      </HeaderIconButton>
      <div className="min-w-0 text-center">
        <h2 className="text-[15px] leading-tight font-medium">{title}</h2>
        {subtitle ? (
          <p className="text-muted-foreground truncate text-[11px]">
            {subtitle}
          </p>
        ) : null}
      </div>
      <div className="flex justify-end">
        {onClose ? (
          <HeaderIconButton
            label="Close"
            // Closing mid-send would lose the receipt; wait for the result.
            disabled={sendStep === "sending"}
            onClick={() => {
              goHome();
              onClose();
            }}
          >
            <X className="size-4" aria-hidden />
          </HeaderIconButton>
        ) : null}
      </div>
    </div>
  );

  const receiveBody = (
    <div className="flex min-h-0 flex-1 [scrollbar-width:none] flex-col gap-3 overflow-y-auto overscroll-contain px-4 pb-3 [&::-webkit-scrollbar]:hidden">
      {receivable.length > 1 ? (
        <div
          role="radiogroup"
          aria-label="Receive to"
          onKeyDown={(event) => {
            const step =
              event.key === "ArrowRight" || event.key === "ArrowDown"
                ? 1
                : event.key === "ArrowLeft" || event.key === "ArrowUp"
                  ? -1
                  : 0;
            if (!step) return;
            event.preventDefault();
            const index = receivable.findIndex(
              (wallet) => wallet.id === receiveWallet.id,
            );
            const next =
              receivable[
                (index + step + receivable.length) % receivable.length
              ];
            setReceiveWalletId(next.id);
            event.currentTarget
              .querySelector<HTMLElement>(`[data-wallet="${next.id}"]`)
              ?.focus();
          }}
          className={cn(
            "bg-background/70 grid auto-cols-fr grid-flow-col gap-1 rounded-full p-[3px] dark:bg-white/[0.05]",
            surfaceBorder,
          )}
        >
          {receivable.map((wallet) => {
            const active = wallet.id === receiveWallet.id;
            return (
              <button
                key={wallet.id}
                type="button"
                role="radio"
                aria-checked={active}
                tabIndex={active ? 0 : -1}
                data-wallet={wallet.id}
                onClick={() => setReceiveWalletId(wallet.id)}
                className={cn(
                  "relative flex h-9 items-center justify-center gap-1.5 rounded-full text-sm font-medium transition-colors",
                  active
                    ? "text-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {active ? (
                  <motion.span
                    layoutId="receive-wallet-pill"
                    transition={
                      reducedMotion
                        ? { duration: 0 }
                        : { bounce: 0, duration: 0.3 }
                    }
                    className="bg-card absolute inset-0 rounded-full shadow-sm dark:bg-white/10"
                  />
                ) : null}
                <NetworkLogo
                  network={wallet.network}
                  className="relative size-4"
                />
                <span className="relative truncate">{wallet.network.name}</span>
              </button>
            );
          })}
        </div>
      ) : null}

      <div className="bg-background/70 border-border/60 flex flex-1 flex-col items-center justify-center rounded-[22px] border p-5 dark:border-white/[0.06] dark:bg-white/[0.04]">
        <QrCard
          value={receiveWallet.address}
          size={168}
          network={receiveWallet.network}
        />
        <p className="mt-4 w-full text-center font-mono text-sm text-balance break-all">
          {receiveWallet.address}
        </p>
        <p className="text-muted-foreground mt-1 text-xs">
          Only send {receiveWallet.network.name} assets to this address.
        </p>
      </div>
    </div>
  );

  const fundOptionCount = fundOptions?.length ?? 0;

  const fundBody = fundOption ? (
    <div className="flex min-h-0 flex-1 [scrollbar-width:none] flex-col gap-3 overflow-y-auto overscroll-contain px-4 pb-3 [&::-webkit-scrollbar]:hidden">
      <div className="bg-background/70 border-border/60 relative rounded-[22px] border p-4 text-sm dark:border-white/[0.06] dark:bg-white/[0.04]">
        <p className="text-muted-foreground">Arrives as</p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button
            type="button"
            aria-expanded={fundMenuOpen}
            onClick={(event) => {
              menuTrigger.current = event.currentTarget;
              setFundMenuOpen((open) => !open);
            }}
            className="bg-card focus-visible:ring-ring flex h-11 items-center gap-2 rounded-2xl px-3 text-sm font-medium shadow-sm transition-[transform,background-color] duration-150 ease-out focus-visible:ring-2 focus-visible:outline-none active:scale-[0.97] dark:bg-white/10"
          >
            <TokenLogo
              symbol={fundOption.token.symbol}
              logo={fundOption.token.logo}
              className="size-6"
            />
            <span className="min-w-0 truncate">{fundOption.token.symbol}</span>
            {fundOptionCount > 1 ? (
              <ChevronDown
                className={cn(
                  "text-muted-foreground ml-auto size-4 shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
                  fundMenuOpen && "rotate-180",
                )}
                aria-hidden
              />
            ) : null}
          </button>
          <button
            type="button"
            aria-expanded={fundMenuOpen}
            onClick={(event) => {
              menuTrigger.current = event.currentTarget;
              setFundMenuOpen((open) => !open);
            }}
            className="bg-card focus-visible:ring-ring flex h-11 items-center gap-2 rounded-2xl px-3 text-sm font-medium shadow-sm transition-[transform,background-color] duration-150 ease-out focus-visible:ring-2 focus-visible:outline-none active:scale-[0.97] dark:bg-white/10"
          >
            <NetworkLogo network={fundOption.network} className="size-6" />
            <span className="min-w-0 truncate">{fundOption.network.name}</span>
            {fundOptionCount > 1 ? (
              <ChevronDown
                className={cn(
                  "text-muted-foreground ml-auto size-4 shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
                  fundMenuOpen && "rotate-180",
                )}
                aria-hidden
              />
            ) : null}
          </button>
        </div>
        <dl className="border-border/60 mt-4 grid grid-cols-3 border-t pt-3 dark:border-white/[0.06]">
          {[
            ["Fee", fundOption.fee ?? "\u2014"],
            [
              "Ready in",
              fundOption.eta ? `\u2248 ${fundOption.eta}` : "\u2014",
            ],
            ["Minimum", fundOption.minimum ?? "\u2014"],
          ].map(([label, value], index) => (
            <div
              key={label}
              className={cn(
                "flex min-w-0 flex-col-reverse gap-0.5",
                index > 0 &&
                  "border-border/60 border-l pl-3 dark:border-white/[0.06]",
              )}
            >
              <dt className="text-muted-foreground text-[11px]">{label}</dt>
              <dd
                className={cn(
                  "truncate font-medium tabular-nums",
                  label === "Minimum" &&
                    fundOption.minimum &&
                    "text-amber-700 dark:text-amber-400",
                )}
              >
                {value}
              </dd>
            </div>
          ))}
        </dl>
        <AnimatePresence>
          {fundMenuOpen ? (
            <MenuPanel reducedMotion={reducedMotion} className="inset-x-0">
              {fundOptions?.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => {
                    selectFundOption(option);
                    menuTrigger.current?.focus();
                  }}
                  className={menuItem}
                >
                  <span className="flex shrink-0 items-center -space-x-1.5">
                    <TokenLogo
                      symbol={option.token.symbol}
                      logo={option.token.logo}
                      className="ring-card size-6 rounded-full ring-2"
                    />
                    <NetworkLogo
                      network={option.network}
                      className="ring-card size-6 rounded-full ring-2"
                    />
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">
                    {option.token.symbol} on {option.network.name}
                  </span>
                  {option.id === fundOption.id ? (
                    <Check className="size-4 shrink-0" aria-hidden />
                  ) : null}
                </button>
              ))}
            </MenuPanel>
          ) : null}
        </AnimatePresence>
      </div>

      <div className="bg-background/70 border-border/60 rounded-[22px] border p-4 dark:border-white/[0.06] dark:bg-white/[0.04]">
        <div className="flex items-start gap-3">
          <p className="min-w-0 flex-1 self-center font-mono text-sm text-balance break-all">
            {fundOption.address}
          </p>
          <button
            type="button"
            aria-pressed={showFundQr}
            aria-label={showFundQr ? "Hide QR code" : "Show QR code"}
            title={showFundQr ? "Hide QR code" : "Show QR code"}
            onClick={() => setShowFundQr((shown) => !shown)}
            className="bg-card focus-visible:ring-ring grid size-10 shrink-0 place-items-center rounded-xl shadow-sm transition-[transform,background-color] duration-150 ease-out focus-visible:ring-2 focus-visible:outline-none active:scale-[0.97] dark:bg-white/10"
          >
            <QrCodeIcon className="size-4" aria-hidden />
          </button>
        </div>
        <AnimatePresence initial={false}>
          {showFundQr ? (
            <motion.div
              key="qr"
              initial={
                reducedMotion ? { opacity: 0 } : { height: 0, opacity: 0 }
              }
              animate={
                reducedMotion ? { opacity: 1 } : { height: "auto", opacity: 1 }
              }
              exit={
                reducedMotion
                  ? { opacity: 0 }
                  : {
                      height: 0,
                      opacity: 0,
                      transition: { type: "spring", bounce: 0, duration: 0.24 },
                    }
              }
              transition={
                reducedMotion
                  ? { duration: 0.15 }
                  : { type: "spring", bounce: 0, duration: 0.32 }
              }
              className="overflow-hidden"
            >
              <div className="mt-4 flex flex-col items-center">
                <QrCard
                  value={fundOption.address}
                  size={136}
                  network={fundOption.network}
                />
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
        {fundStatus === "watching" || fundStatus === "received" ? (
          <p
            aria-live="polite"
            className={cn(
              "mt-3 flex items-center justify-center gap-1.5 text-xs",
              fundStatus === "received"
                ? "font-medium text-emerald-600 dark:text-emerald-400"
                : "text-muted-foreground",
            )}
          >
            {fundStatus === "received" ? (
              <>
                <Check className="size-3.5" aria-hidden />
                Deposit received
              </>
            ) : (
              <>
                <Loader2
                  className="size-3.5 animate-spin motion-reduce:animate-none"
                  aria-hidden
                />
                Watching for your deposit{"\u2026"}
              </>
            )}
          </p>
        ) : null}
      </div>
    </div>
  ) : null;

  const fundFooter = fundOption ? (
    <div className="flex flex-col gap-2 px-4 pt-2 pb-4">
      <PrimaryCopyButton
        address={fundOption.address}
        reducedMotion={reducedMotion}
      />
      {onBuy ? (
        <button
          type="button"
          onClick={onBuy}
          className="text-muted-foreground hover:text-foreground focus-visible:ring-ring self-center rounded-md text-xs underline-offset-2 transition-colors hover:underline focus-visible:ring-2 focus-visible:outline-none"
        >
          Buy with card instead
        </button>
      ) : null}
    </div>
  ) : null;

  return (
    <div
      ref={rootRef}
      onKeyDown={onKeyDown}
      // Hosts read this to hold the wallet open until a send settles.
      data-sending={sendStep === "sending" || undefined}
      className={cn(
        "border-border bg-card relative w-full max-w-[400px] overflow-hidden rounded-[28px] border",
        className,
      )}
    >
      <div
        ref={frameRef}
        className="relative flex max-h-[min(640px,calc(100dvh-2rem))] flex-col"
      >
        <AnimatePresence mode="popLayout" initial={false} custom={dir}>
          <Page
            key={pageKey}
            data-page={pageKey}
            custom={dir}
            variants={slideVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={slideTransition}
            className={cn(
              "flex min-h-0 flex-col",
              // Home fits its content; the other pages keep the full frame.
              pageKey !== "home" && "h-[min(640px,calc(100dvh-2rem))]",
            )}
          >
            {view === "home" ? (
              <>
                <header className="flex items-center gap-2 px-4 pt-3 pb-2">
                  {onSwitchAccount ? (
                    <button
                      type="button"
                      onClick={onSwitchAccount}
                      aria-label={`Switch account, ${identity.label}`}
                      className={cn(
                        "bg-background/70 hover:bg-background focus-visible:ring-ring flex h-11 min-w-0 items-center gap-2 rounded-full pr-2.5 pl-[3px] transition-colors focus-visible:ring-2 focus-visible:outline-none dark:bg-white/[0.05] dark:hover:bg-white/[0.08]",
                        surfaceBorder,
                      )}
                    >
                      {identityChip}
                      <ChevronDown
                        className="text-muted-foreground size-3.5 shrink-0"
                        aria-hidden
                      />
                    </button>
                  ) : (
                    <div
                      className={cn(
                        "bg-background/70 flex h-11 min-w-0 items-center gap-2 rounded-full pr-3.5 pl-[3px] dark:bg-white/[0.05]",
                        surfaceBorder,
                      )}
                    >
                      {identityChip}
                    </div>
                  )}

                  {onActivity || onSettings || onClose ? (
                    <div
                      className={cn(
                        "bg-background/70 ml-auto flex h-11 shrink-0 items-center gap-0.5 rounded-full p-[3px] dark:bg-white/[0.05]",
                        surfaceBorder,
                      )}
                    >
                      {onActivity ? (
                        <HeaderIconButton label="Activity" onClick={onActivity}>
                          <History
                            className="size-[18px]"
                            strokeWidth={1.75}
                            aria-hidden
                          />
                        </HeaderIconButton>
                      ) : null}
                      {onSettings ? (
                        <HeaderIconButton label="Settings" onClick={onSettings}>
                          <Settings
                            className="size-[18px]"
                            strokeWidth={1.75}
                            aria-hidden
                          />
                        </HeaderIconButton>
                      ) : null}
                      {onClose ? (
                        <HeaderIconButton label="Close" onClick={onClose}>
                          <X
                            className="size-[18px]"
                            strokeWidth={1.75}
                            aria-hidden
                          />
                        </HeaderIconButton>
                      ) : null}
                    </div>
                  ) : null}
                </header>

                <div
                  ref={homeScrollRef}
                  onScroll={updateMoreBelow}
                  className="min-h-0 flex-1 [scrollbar-width:none] overflow-y-auto overscroll-contain px-4 pt-3 pb-5 data-[more=true]:[mask-image:linear-gradient(to_bottom,black_calc(100%-40px),transparent)] [&::-webkit-scrollbar]:hidden"
                >
                  <section aria-label="Balance">
                    <p className="text-[40px] leading-none font-normal tracking-tight tabular-nums">
                      <RollingNumber
                        value={formatUsd(totalUsd)}
                        reducedMotion={reducedMotion}
                      />
                    </p>
                    {change24h ? (
                      <p className="mt-2 text-sm">
                        <span className={changeTone(change24h.percent)}>
                          {signFor(change24h.percent)}
                          {formatUsd(Math.abs(change24h.usd))} (
                          {signFor(change24h.percent)}
                          {formatPercent(change24h.percent)})
                        </span>{" "}
                        <span className="text-muted-foreground">Today</span>
                      </p>
                    ) : null}
                  </section>

                  <div className={cn("mt-4 grid gap-2", tileCols)}>
                    {tiles.map(
                      ({ key, label, icon: Icon, onClick, disabled }) => (
                        <button
                          key={key}
                          type="button"
                          data-tile={key}
                          onClick={() => {
                            returnFocus.current = key;
                            onClick?.();
                          }}
                          disabled={disabled}
                          className="group bg-background/70 hover:bg-background focus-visible:ring-ring border-border/60 flex h-16 flex-col items-center justify-center gap-1.5 rounded-2xl border text-xs font-medium transition-[transform,background-color] duration-150 ease-out focus-visible:ring-2 focus-visible:outline-none active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 dark:border-white/[0.06] dark:bg-white/[0.05] dark:hover:bg-white/[0.08]"
                        >
                          <span className="grid size-[26px] place-items-center transition-transform duration-150 ease-out group-active:scale-[0.92] motion-reduce:transition-none">
                            <Icon
                              className={cn(
                                "size-[22px] transition-transform duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transform-none motion-reduce:transition-none",
                                // Diagonal arrows fill less of their box.
                                (key === "send" || key === "receive") &&
                                  "size-[26px]",
                                tileHint[key],
                              )}
                              strokeWidth={1.75}
                              aria-hidden
                            />
                          </span>
                          {label}
                        </button>
                      ),
                    )}
                  </div>

                  <section aria-label="Main wallet" className="mt-4">
                    <div className="mb-1.5 flex items-center justify-between px-1">
                      <p className={sectionLabel}>
                        Main wallet
                        <span className={sectionBadge}>
                          {mainWallet.network.name}
                        </span>
                      </p>
                      <span className={sectionTotal}>
                        {formatUsd(walletTotal(mainWallet))}
                      </span>
                    </div>

                    <div className="bg-background/70 border-border/60 rounded-2xl border px-3 dark:border-white/[0.06] dark:bg-white/[0.04]">
                      <div className="text-muted-foreground flex h-9 items-center gap-2 text-xs">
                        <NetworkLogo
                          network={mainWallet.network}
                          className="size-4"
                        />
                        <span className="font-mono">
                          {shortAddress(mainWallet.address)}
                        </span>
                        <CopyButton
                          address={mainWallet.address}
                          network={mainWallet.network.name}
                        />
                      </div>
                      <div className="bg-border/60 h-px dark:bg-white/[0.06]" />
                      {mainEmpty ? (
                        <div className="flex flex-col items-center gap-1.5 py-5 text-center">
                          <p className="text-sm font-medium">
                            Fund your wallet to get started
                          </p>
                          <p className="text-muted-foreground text-xs">
                            Add{" "}
                            {mainWallet.tokens[0]?.symbol ??
                              mainWallet.network.name}{" "}
                            to send, swap and trade.
                          </p>
                          {fundEnabled ? (
                            <PixelButton
                              onClick={() => {
                                returnFocus.current = "fund";
                                (fundOptions?.length ? openFund : onFund)?.();
                              }}
                              className="mt-1.5 h-10 px-5 text-sm"
                            >
                              <span className="inline-flex items-center gap-1.5">
                                <Plus className="size-4" aria-hidden />
                                Fund wallet
                              </span>
                            </PixelButton>
                          ) : null}
                        </div>
                      ) : (
                        <ul className="divide-border/60 divide-y dark:divide-white/[0.06]">
                          {sortedTokens.map((token) => (
                            <TokenRow
                              key={token.symbol}
                              token={token}
                              showNetwork
                              logoClassName="size-9"
                              className="h-14"
                            />
                          ))}
                        </ul>
                      )}
                    </div>
                  </section>

                  {embeddedWallets ? (
                    <section aria-label="Embedded wallets" className="mt-4">
                      <div className="mb-1.5 flex items-center justify-between px-1">
                        <p className={sectionLabel}>
                          Embedded wallets
                          <span className={sectionBadge}>
                            {embedded.length}
                          </span>
                        </p>
                        <span className={sectionTotal}>
                          {formatUsd(
                            embedded.reduce(
                              (sum, wallet) => sum + walletTotal(wallet),
                              0,
                            ),
                          )}
                        </span>
                      </div>

                      {embedded.length === 0 ? (
                        <div className="bg-background/70 border-border/60 flex flex-col items-center gap-2 rounded-2xl border px-4 py-4 text-center dark:border-white/[0.06] dark:bg-white/[0.04]">
                          <span className="bg-muted grid size-10 place-items-center rounded-full dark:bg-white/10">
                            <Wallet
                              className="text-muted-foreground size-5"
                              aria-hidden
                            />
                          </span>
                          <p className="text-sm font-medium">
                            Create embedded wallets
                          </p>
                          <p className="text-muted-foreground text-xs">
                            Your app creates one wallet per chain for you.
                          </p>
                          {onCreateEmbeddedWallets ? (
                            <button
                              type="button"
                              onClick={onCreateEmbeddedWallets}
                              className="bg-muted text-foreground hover:bg-muted/70 focus-visible:ring-ring mt-1 h-9 rounded-full px-4 text-sm font-medium transition-[transform,background-color] duration-150 ease-out focus-visible:ring-2 focus-visible:outline-none active:scale-[0.97] dark:bg-white/10 dark:hover:bg-white/[0.14]"
                            >
                              Create wallets
                            </button>
                          ) : null}
                        </div>
                      ) : (
                        <div className="bg-background/70 border-border/60 rounded-2xl border px-3 dark:border-white/[0.06] dark:bg-white/[0.04]">
                          <ul className="divide-border/60 divide-y dark:divide-white/[0.06]">
                            {embedded.map((wallet) => {
                              const ready =
                                wallet.status === undefined ||
                                wallet.status === "ready";
                              const open =
                                ready && openWalletIds.includes(wallet.id);
                              const panelId = `wallet-tokens-${wallet.id}`;
                              const walletTokens = [...wallet.tokens].sort(
                                (a, b) => b.usdValue - a.usdValue,
                              );
                              const previewTokens = walletTokens.slice(0, 3);
                              return (
                                <li key={wallet.id} className="relative">
                                  <div className="relative flex h-14 items-center gap-3">
                                    {ready ? (
                                      <button
                                        type="button"
                                        aria-expanded={open}
                                        aria-controls={panelId}
                                        aria-label={`${open ? "Hide" : "Show"} ${wallet.network.name} tokens`}
                                        onClick={(event) => {
                                          setOpenWalletIds((ids) =>
                                            open
                                              ? ids.filter(
                                                  (id) => id !== wallet.id,
                                                )
                                              : [...ids, wallet.id],
                                          );
                                          const row =
                                            event.currentTarget.closest("li");
                                          if (!open && row)
                                            followReveal(row, reducedMotion);
                                        }}
                                        className="focus-visible:ring-ring hover:bg-foreground/[0.04] absolute inset-y-1 -right-1.5 -left-1.5 rounded-xl transition-colors focus-visible:ring-2 focus-visible:outline-none dark:hover:bg-white/[0.04]"
                                      />
                                    ) : null}
                                    <NetworkLogo
                                      network={wallet.network}
                                      className="size-9"
                                    />
                                    <div className="min-w-0 flex-1">
                                      <p className="text-sm font-medium">
                                        {wallet.network.name}
                                      </p>
                                      <p className="text-muted-foreground mt-0.5 text-xs">
                                        {ready ? (
                                          `${walletTokens.length} ${walletTokens.length === 1 ? "token" : "tokens"}`
                                        ) : (
                                          <span className="font-mono">
                                            {shortAddress(wallet.address)}
                                          </span>
                                        )}
                                      </p>
                                    </div>

                                    {wallet.status === "creating" ? (
                                      <span className="text-muted-foreground flex shrink-0 items-center gap-1.5 text-xs">
                                        <Loader2
                                          className="size-3.5 animate-spin motion-reduce:animate-none"
                                          aria-hidden
                                        />
                                        Creating{"\u2026"}
                                      </span>
                                    ) : wallet.status === "failed" ? (
                                      <div className="flex shrink-0 flex-col items-end gap-0.5">
                                        <span className="text-xs font-medium text-amber-600 dark:text-amber-400">
                                          Failed
                                        </span>
                                        {onRetryWallet ? (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              onRetryWallet(wallet)
                                            }
                                            className="hover:text-foreground focus-visible:ring-ring text-xs font-medium underline underline-offset-2 transition-colors focus-visible:ring-2 focus-visible:outline-none"
                                          >
                                            Retry
                                          </button>
                                        ) : null}
                                      </div>
                                    ) : (
                                      <div className="flex shrink-0 items-center gap-2">
                                        {previewTokens.length > 0 ? (
                                          <div className="flex items-center -space-x-1.5">
                                            {previewTokens.map((token) => (
                                              <TokenLogo
                                                key={token.symbol}
                                                symbol={token.symbol}
                                                logo={token.logo}
                                                className={cn(
                                                  "size-5 rounded-full ring-2",
                                                  surfaceRing,
                                                )}
                                              />
                                            ))}
                                          </div>
                                        ) : null}
                                        {walletTokens.length >
                                        previewTokens.length ? (
                                          <span className="text-muted-foreground text-[11px]">
                                            +
                                            {walletTokens.length -
                                              previewTokens.length}
                                          </span>
                                        ) : null}
                                        <span className="text-sm font-medium tabular-nums">
                                          {formatUsd(walletTotal(wallet))}
                                        </span>
                                        <ChevronDown
                                          className={cn(
                                            // Rotating lifts it above the row button; let taps pass through.
                                            "text-muted-foreground pointer-events-none size-4 shrink-0 transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
                                            open && "rotate-180",
                                          )}
                                          aria-hidden
                                        />
                                      </div>
                                    )}
                                  </div>
                                  {ready ? (
                                    <div
                                      id={panelId}
                                      inert={!open}
                                      className={cn(
                                        "grid",
                                        reducedMotion
                                          ? "transition-opacity duration-150"
                                          : "transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]",
                                        open
                                          ? "grid-rows-[1fr] opacity-100"
                                          : "grid-rows-[0fr] opacity-0",
                                      )}
                                    >
                                      <div className="min-h-0 overflow-hidden">
                                        <ul className="divide-border/60 divide-y pb-1 dark:divide-white/[0.06]">
                                          <li className="text-muted-foreground flex h-9 items-center gap-1 pl-12 text-xs">
                                            <span className="font-mono">
                                              {shortAddress(wallet.address)}
                                            </span>
                                            <CopyButton
                                              address={wallet.address}
                                              network={wallet.network.name}
                                            />
                                          </li>
                                          {walletTokens.map((token) => (
                                            <TokenRow
                                              key={token.symbol}
                                              token={token}
                                              logoClassName="size-7"
                                              className="h-12 pr-0 pl-12"
                                            />
                                          ))}
                                        </ul>
                                      </div>
                                    </div>
                                  ) : null}
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      )}

                      {onBridge ? (
                        <button
                          type="button"
                          onClick={onBridge}
                          className={cn(
                            "bg-background/70 hover:bg-background focus-visible:ring-ring mt-2 flex h-10 w-full items-center justify-center gap-2 rounded-full text-sm font-medium transition-[transform,background-color] duration-150 ease-out focus-visible:ring-2 focus-visible:outline-none active:scale-[0.97] dark:bg-white/[0.05] dark:hover:bg-white/[0.08]",
                            surfaceBorder,
                          )}
                        >
                          <ArrowLeftRight className="size-4" aria-hidden />
                          Bridge to trade
                        </button>
                      ) : null}
                    </section>
                  ) : null}
                </div>
              </>
            ) : view === "send" && sendStep === "done" ? (
              <>
                {pageHeader("Send")}
                <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-4 text-center">
                  <motion.div
                    initial={{ opacity: 0, scale: reducedMotion ? 1 : 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{
                      type: "spring",
                      bounce: 0,
                      duration: reducedMotion ? 0.15 : 0.32,
                    }}
                    className="grid size-14 place-items-center rounded-full bg-emerald-500/15"
                  >
                    {/* The tick draws itself once the circle lands: a rare, earned moment. */}
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={2.5}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden
                      className="size-7 text-emerald-600 dark:text-emerald-400"
                    >
                      <motion.path
                        d="M20 6 9 17l-5-5"
                        initial={{ pathLength: reducedMotion ? 1 : 0 }}
                        animate={{ pathLength: 1 }}
                        transition={{
                          duration: 0.35,
                          delay: 0.15,
                          ease: [0.23, 1, 0.32, 1],
                        }}
                      />
                    </svg>
                  </motion.div>
                  <p className="mt-4 text-lg font-medium">Sent</p>
                  <p className="text-muted-foreground mt-1 text-sm">
                    {sent
                      ? `${formatAmount(sent.amount)} ${sent.symbol} to ${shortAddress(sent.to)}`
                      : null}
                  </p>
                  {sent?.explorerUrl ? (
                    <a
                      href={sent.explorerUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-muted-foreground hover:text-foreground focus-visible:ring-ring mt-3 inline-flex items-center gap-1 text-sm underline underline-offset-2 transition-colors focus-visible:ring-2 focus-visible:outline-none"
                    >
                      View on explorer
                      <ExternalLink className="size-3.5" aria-hidden />
                    </a>
                  ) : null}
                </div>
                <div className="px-4 pt-2 pb-4">
                  <PixelButton
                    onClick={goHome}
                    data-autofocus
                    className={primaryButton}
                  >
                    Done
                  </PixelButton>
                </div>
              </>
            ) : view === "receive" ? (
              <>
                {pageHeader(
                  "Receive",
                  `From another ${receiveWallet.network.name} wallet`,
                )}
                {receiveBody}
                <div className="px-4 pt-2 pb-4">
                  <PrimaryCopyButton
                    address={receiveWallet.address}
                    reducedMotion={reducedMotion}
                  />
                </div>
              </>
            ) : view === "fund" ? (
              <>
                {pageHeader(
                  "Deposit funds",
                  "From an exchange or another chain",
                )}
                {fundBody}
                {fundFooter}
              </>
            ) : (
              <>
                {pageHeader(
                  sendStep === "review" || sendStep === "sending"
                    ? "Review"
                    : "Send",
                )}
                {sendStep === "form" || (sendStep === "review" && !token)
                  ? formBody
                  : reviewBody}
                {sendStep === "form" ? (
                  <div className="px-4 pt-2 pb-4">
                    <PixelButton
                      disabled={formDisabled}
                      onClick={() => {
                        if (formDisabled || !token) return;
                        draftId.current += 1;
                        setTokenSymbol(token.symbol);
                        // Review fixes the token amount; later price moves
                        // only change the approximate USD shown.
                        if (inputMode === "usd") {
                          setAmountText(trimNumber(tokenAmount));
                          setInputMode("token");
                        }
                        setDir(1);
                        setSendStep("review");
                      }}
                      className={primaryButton}
                    >
                      <SwapLabel id={formLabel} reducedMotion={reducedMotion}>
                        {formLabel}
                      </SwapLabel>
                    </PixelButton>
                    <p className="text-muted-foreground mt-2 text-center text-[11px]">
                      Transfers on {fromWallet.network.name} can{"'"}t be
                      reversed.
                    </p>
                  </div>
                ) : (
                  <div className="px-4 pt-2 pb-4">
                    {sendError && sendStep === "review" ? (
                      <div
                        role="alert"
                        className="mb-2 rounded-xl bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400"
                      >
                        {sendError}
                      </div>
                    ) : null}
                    <PixelButton
                      onClick={confirmSend}
                      disabled={sendStep === "sending"}
                      className={primaryButton}
                    >
                      <SwapLabel id={sendStep} reducedMotion={reducedMotion}>
                        {sendStep === "sending" ? (
                          <>
                            <Loader2
                              className="size-4 animate-spin motion-reduce:animate-none"
                              aria-hidden
                            />
                            Sending{"\u2026"}
                          </>
                        ) : (
                          "Confirm send"
                        )}
                      </SwapLabel>
                    </PixelButton>
                  </div>
                )}
              </>
            )}
          </Page>
        </AnimatePresence>
      </div>
    </div>
  );
}
