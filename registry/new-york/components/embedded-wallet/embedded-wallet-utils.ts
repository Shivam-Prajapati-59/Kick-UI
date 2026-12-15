"use client";

import { useSyncExternalStore, type ReactNode } from "react";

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

export const menuItem =
  "hover:bg-muted focus-visible:ring-ring flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none";

// PixelButton takes the theme's --primary, so it follows the host app's brand.
export const primaryButton =
  "h-12 w-full px-6 text-[15px] transition-[box-shadow,opacity] disabled:pointer-events-none disabled:opacity-40";

// Inner cards are background/70 over the card; rings on them match that blend.
export const surfaceRing =
  "ring-[color-mix(in_oklab,var(--background)_70%,var(--card))] dark:ring-[color-mix(in_oklab,white_4%,var(--card))]";

// Section headings read as sentence case; the total beside them is real data,
// so it gets the same size and near-full contrast, not a faint caption.
export const sectionLabel =
  "text-foreground flex items-center gap-1.5 text-[13px] font-semibold";
// Network or count beside a heading, as a small badge instead of a "·".
export const sectionBadge =
  "bg-muted text-muted-foreground rounded-full px-1.5 py-px text-[11px] font-medium tabular-nums dark:bg-white/[0.08]";
export const sectionTotal =
  "text-foreground/80 text-[13px] font-medium tabular-nums";

// Small pill actions inside cards (Max, Paste), as in Swap Panel.
export const chip =
  "border-border/60 bg-card hover:bg-background focus-visible:ring-ring shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-[transform,background-color] duration-150 ease-out focus-visible:ring-2 focus-visible:outline-none active:scale-[0.97] dark:border-white/[0.08] dark:bg-white/[0.06] dark:hover:bg-white/10";

// Each action hints at where it goes on hover: funds come in, sends leave
// up and out, receives arrive down and in, swaps flip.
export const tileHint: Record<string, string> = {
  fund: "group-hover:rotate-90",
  send: "group-hover:translate-x-[2px] group-hover:-translate-y-[2px]",
  receive: "group-hover:-translate-x-[2px] group-hover:translate-y-[2px]",
  swap: "group-hover:rotate-180",
};

export const boxLabel =
  "text-muted-foreground text-[11px] font-medium tracking-[0.14em] uppercase";

export const surfaceBorder = "border-border/60 border dark:border-white/[0.06]";

// Native coin kept back on Max so the send can still pay its network fee.
export const FEE_RESERVE = { solana: 0.001, evm: 0.0001 } as const;

export function formatUsd(value: number) {
  return usdFormatter.format(value);
}

export function formatAmount(value: number) {
  return value.toLocaleString("en-US", { maximumFractionDigits: 6 });
}

export function formatPercent(value: number) {
  return `${Math.abs(value).toFixed(2)}%`;
}

export function shortAddress(address: string) {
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
export function followReveal(element: HTMLElement, reducedMotion: boolean) {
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
export function usePrefersReducedMotion() {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(reducedMotionQuery).matches,
    () => false,
  );
}

export function walletTotal(wallet: WalletAccount) {
  return wallet.tokens.reduce((sum, token) => sum + token.usdValue, 0);
}

export function tokenPrice(token: WalletToken) {
  if (token.price != null) return token.price;
  return token.balance > 0 ? token.usdValue / token.balance : 0;
}

// Six-place units rounded down; only float noise (like 1.5 - 0.001) rounds up.
function floorUnits(value: number) {
  let units = Math.round(value * 1e6);
  if (units / 1e6 - value > Math.abs(value) * 1e-12) units -= 1;
  return units;
}

// Rounds down to six places, so a filled Max never exceeds the limit.
export function floorAmount(value: number) {
  return String(floorUnits(value) / 1e6);
}

export function trimNumber(value: number) {
  return String(Number(value.toFixed(6)));
}

export function amountFitsLimit(value: number, limit: number) {
  return Math.round(value * 1e6) <= floorUnits(limit);
}

// Returns null for anything that is not a plain decimal with up to six
// places, so the field keeps its last valid value instead of guessing.
export function sanitizeAmount(value: string) {
  const cleaned = value.replace(/\s/g, "");
  if (/^\d*(\.\d{0,6})?$/.test(cleaned)) return cleaned;
  if (/^\d{1,3}(,\d{3})+(\.\d{0,6})?$/.test(cleaned)) return cleaned;
  if (/^\d{1,3}(,\d{3})*,\d{0,2}$/.test(cleaned)) return cleaned;
  return null;
}

export function parseAmount(value: string) {
  const cleaned = value.replace(/\s/g, "");
  if (
    !/^\d*(\.\d{0,6})?$/.test(cleaned) &&
    !/^\d{1,3}(,\d{3})+(\.\d{0,6})?$/.test(cleaned)
  ) {
    return null;
  }
  const amount = Number(cleaned.replace(/,/g, ""));
  return Number.isFinite(amount) ? amount : null;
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
export function isValidAddress(address: string, kind?: "evm" | "solana") {
  if (!address) return false;
  if (kind === "solana")
    return (
      /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address) &&
      base58Length(address) === 32
    );
  return /^0x[0-9a-fA-F]{40}$/.test(address);
}

export function addressGradient(address: string) {
  let hash = 0;
  for (let i = 0; i < address.length; i += 1) {
    hash = (hash * 31 + address.charCodeAt(i)) >>> 0;
  }
  return `linear-gradient(135deg, oklch(0.75 0.14 ${hash % 360}), oklch(0.6 0.16 ${(hash * 7 + 120) % 360}))`;
}

export function changeTone(value: number) {
  if (value === 0) return "text-muted-foreground";
  return value < 0
    ? "text-red-600 dark:text-red-400"
    : "text-emerald-600 dark:text-emerald-400";
}

export function signFor(value: number) {
  if (value === 0) return "";
  return value < 0 ? "\u2212" : "+";
}
