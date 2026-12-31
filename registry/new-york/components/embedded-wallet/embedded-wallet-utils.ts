"use client";

import { useSyncExternalStore, type ReactNode } from "react";

export type WalletNetwork = {
  /** Network id. */
  id: string;
  /** Network name shown in badges and labels. */
  name: string;
  /** Network logo image URL. */
  logo?: string;
  /** Network kind used for address validation and fee reserve. */
  kind?: "evm" | "solana";
};

export type WalletToken = {
  /** Token symbol, e.g. "USDC". */
  symbol: string;
  /** Token name shown in the picker. */
  name?: string;
  /** Token logo image URL. */
  logo?: string;
  /** Token balance in the base unit. */
  balance: number;
  /** Token balance in USD. */
  usdValue: number;
  /** USD price per token. */
  price?: number;
  /** Percent. */
  change24h?: number;
  /** Token network, shown as a chain badge when not native. */
  network?: WalletNetwork;
  /** The network's own coin; hides the network badge. */
  native?: boolean;
};

export type WalletAccount = {
  /** Wallet account id. */
  id: string;
  /** Account's network. */
  network: WalletNetwork;
  /** Wallet address. */
  address: string;
  /** Tokens held by the wallet. */
  tokens: WalletToken[];
  /** Wallet creation status. */
  status?: "ready" | "creating" | "failed";
};

export type AccountIdentity = {
  /** Identity label shown in the header. */
  label: string;
  /** Sign-in method shown as a mark. */
  method: "google" | "email" | "apple" | "x" | "wallet";
  /** Identity avatar image URL. */
  avatarUrl?: string;
};

export type SendDraft = {
  /** Wallet to send from. */
  from: WalletAccount;
  /** Token to send. */
  token: WalletToken;
  /** Amount to send in the base unit. */
  amount: number;
  /** Recipient address. */
  to: string;
};

export type SendResult = {
  /** Explorer URL for the sent transaction. */
  explorerUrl?: string;
};

export type FundOption = {
  /** Funding option id. */
  id: string;
  /** Token the deposit arrives as. */
  token: { symbol: string; logo?: string };
  /** Network the deposit arrives on. */
  network: WalletNetwork;
  /** Deposit address shown to the user. */
  address: string;
  /** Fee shown in the funding summary. */
  fee?: string;
  /** Estimated arrival time shown in the summary. */
  eta?: string;
  /** Minimum deposit shown in the summary. */
  minimum?: string;
};

export type EmbeddedWalletProps = {
  /** Signed-in identity shown in the header. */
  identity: AccountIdentity;
  /** The user's main wallet. */
  mainWallet: WalletAccount;
  /** Created embedded wallets, one per chain. */
  embeddedWallets?: WalletAccount[];
  /** 24h change shown under the total balance. */
  change24h?: { usd: number; percent: number };
  /** Funding options offered in the fund page. */
  fundOptions?: FundOption[];
  /** Funding status shown under the address. */
  fundStatus?: "idle" | "watching" | "received";
  /** Fired when the user picks a funding option. */
  onFundOptionChange?: (option: FundOption) => void;
  /** Fired by the "Buy with card instead" link. */
  onBuy?: () => void;
  /** Fired when the user funds the wallet. */
  onFund?: () => void;
  /** Fired by the swap tile. */
  onSwap?: () => void;
  /** Sends a draft; returns an optional explorer URL. */
  onSend?: (draft: SendDraft) => Promise<SendResult | void>;
  /** Returns a formatted fee, like "$0.002". */
  estimateFee?: (draft: SendDraft) => Promise<string>;
  /** App name or logo; shows "Network fee sponsored by {feeSponsor}". */
  feeSponsor?: ReactNode;
  /** Fired by the "Bridge to trade" button. */
  onBridge?: () => void;
  /** Fired by the "Create wallets" button. */
  onCreateEmbeddedWallets?: () => void;
  /** Retries creating a failed embedded wallet. */
  onRetryWallet?: (w: WalletAccount) => void;
  /** Fired by the activity button. */
  onActivity?: () => void;
  /** Fired by the settings button. */
  onSettings?: () => void;
  /** Fired when the user closes the wallet. */
  onClose?: () => void;
  /** Fired by the account switcher. */
  onSwitchAccount?: () => void;
  /** Extra class name merged onto the root. */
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
  "border-border/60 bg-card hover:bg-background focus-visible:ring-ring shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-[scale,background-color] duration-150 ease-out focus-visible:ring-2 focus-visible:outline-none active:scale-[0.97] dark:border-white/[0.08] dark:bg-white/[0.06] dark:hover:bg-white/10";

// Where each home tile's icon moves on hover, as Motion targets: funds come in,
// sends leave up and out, receives arrive down and in, swaps flip.
export const tileHint: Record<
  string,
  { x?: number; y?: number; rotate?: number }
> = {
  fund: { rotate: 90 },
  send: { x: 2, y: -2 },
  receive: { x: -2, y: 2 },
  swap: { rotate: 180 },
};

// Shared by everything that expands (token lists, the QR code) and the arrows
// that turn with them, so they read as one motion. No bounce: this holds money.
export const expandSpring = {
  type: "spring",
  bounce: 0,
  duration: 0.32,
} as const;

export const boxLabel =
  "text-muted-foreground text-[11px] font-medium tracking-[0.14em] uppercase";

export const surfaceBorder = "border-border/60 border dark:border-white/[0.06]";

// Native coin kept back on Max so the send can still pay its network fee.
export const FEE_RESERVE = { solana: 0.001, evm: 0.0001 } as const;

// 1234.5 -> "$1,234.50".
export function formatUsd(value: number) {
  return usdFormatter.format(value);
}

// Token amounts: grouped, with up to six decimals and no padding zeros.
export function formatAmount(value: number) {
  return value.toLocaleString("en-US", { maximumFractionDigits: 6 });
}

// Size only; signFor adds the plus or minus.
export function formatPercent(value: number) {
  return `${Math.abs(value).toFixed(2)}%`;
}

// First and last four characters, keeping an EVM address's 0x.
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
    // Run through the panel's spring, then until settled (cap 700ms).
    if (elapsed < 400 || (distance > 0.5 && elapsed < 700))
      requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

const reducedMotionQuery = "(prefers-reduced-motion: reduce)";

// Re-renders when the visitor changes the system setting while the page is open.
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

// USD value of everything in one wallet.
export function walletTotal(wallet: WalletAccount) {
  return wallet.tokens.reduce((sum, token) => sum + token.usdValue, 0);
}

// USD price of one token, worked out from the holding when none is given.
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

// Six decimals at most, without trailing zeros, ready for the input.
export function trimNumber(value: number) {
  return String(Number(value.toFixed(6)));
}

// Compares in whole millionths, so float noise never blocks a full balance.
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

// The typed amount as a number, or null when it is not a plain decimal.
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

// Two colors hashed from the address: the same address always looks the same.
export function addressGradient(address: string) {
  let hash = 0;
  for (let i = 0; i < address.length; i += 1) {
    hash = (hash * 31 + address.charCodeAt(i)) >>> 0;
  }
  return `linear-gradient(135deg, oklch(0.75 0.14 ${hash % 360}), oklch(0.6 0.16 ${(hash * 7 + 120) % 360}))`;
}

// Text color for a gain, a loss or no change.
export function changeTone(value: number) {
  if (value === 0) return "text-muted-foreground";
  return value < 0
    ? "text-red-600 dark:text-red-400"
    : "text-emerald-600 dark:text-emerald-400";
}

// The sign shown before a change; zero gets none.
export function signFor(value: number) {
  if (value === 0) return "";
  return value < 0 ? "\u2212" : "+";
}
