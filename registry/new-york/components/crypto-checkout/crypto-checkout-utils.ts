// Types for the card's props, and small checks several files use.
import type { ReactNode } from "react";

/** One coin on one network. The same coin on two networks is two entries. */
export type CheckoutCoin = {
  /** Unique, like "usdc-base". */
  id: string;
  symbol: string;
  /** Image URL or data URI. The first letter shows without one. */
  icon?: string;
  /** Network name, like "Base". */
  network: string;
  /** The provider's ID for the network. Lets the card ask for a switch. */
  networkId?: string;
  /** Exact amount to pay, already formatted, like "29.00". */
  amount: string;
  /** Network fee, like "About $0.01". */
  fee?: string;
  /** Shown while no `expiresAt` is set, like "1 USDC = $1.00". */
  rate?: string;
  /** When this amount stops being valid, as a `Date.now()` time. */
  expiresAt?: number;
  /** What the connected wallet holds, already formatted, like "148.20". */
  balance?: string;
  /** Set when the wallet cannot cover the amount. */
  insufficient?: boolean;
  /** Small network logo on the coin. */
  networkIcon?: string;
};

export type CheckoutWalletOption = {
  id: string;
  name: string;
  icon?: string;
  installed?: boolean;
  /** Shown as a "Get" link when the wallet is not installed. */
  installUrl?: string;
};

/**
 * The part of a wallet connection the card needs. Every Connect Wallet
 * connector already returns it, so `wallet={useWagmiWallet()}` works.
 */
export type CheckoutWallet = {
  status:
    | "checking"
    | "disconnected"
    | "connecting"
    | "needs-signature"
    | "signing"
    | "wrong-network"
    | "connected"
    | "error";
  wallets: CheckoutWalletOption[];
  /** The wallet being connected, or the connected one. */
  wallet?: CheckoutWalletOption;
  networkId?: string;
  error?: { rejected?: boolean; message?: string };
  connect: (walletId: string) => void;
  disconnect: () => void;
  /** Stops waiting for the wallet, or clears the last error. */
  reset: () => void;
  switchNetwork?: (networkId?: string) => Promise<unknown>;
  /** `connect` also works while connected, and replaces the wallet. */
  canSwitchWallet?: boolean;
  /** Phone wallets: `start` asks the provider for a code, then `uri` is set. */
  qr?: { uri?: string; start: () => void };
};

export type CheckoutLine = { label: string; value: string };

/** What to print. Return it only once the payment is complete. */
export type CheckoutReceipt = {
  /** Order number or transaction hash. The barcode is drawn from it. */
  id: string;
  /** Where the ID links to, like a block explorer. */
  url?: string;
  /** How it was paid, like "Visa ending 4242". @default the coin amount or the method's label */
  paidWith?: string;
  /** @default now */
  date?: Date;
  /** Rows above the total. @default the item at the full price */
  lines?: CheckoutLine[];
  /** Rows below the total. @default how it was paid */
  details?: CheckoutLine[];
};

/** A way to pay next to crypto, like a card form or PayPal. */
export type CheckoutMethod = {
  id: string;
  label: string;
  /** Shown on the tile, up to 22px tall. Without one, lucide CreditCard. */
  icon?: ReactNode;
  /** Your payment form. It stays mounted while another method is picked. */
  content?: ReactNode;
  /** Button text. @default "Pay {total}" */
  action?: string;
  /**
   * Takes the payment. Leave it out when `content` has its own button.
   * Resolve `undefined` when nothing was charged, like a form error.
   */
  onPay?: () => Promise<CheckoutReceipt | undefined>;
};

export type CryptoCheckoutProps = {
  /** What is being bought. */
  item: { name: string; description?: string; image?: ReactNode };
  /** Formatted price, like "$29.00". */
  total: string;
  /** Coins to pay with, in order. */
  coins: CheckoutCoin[];
  /** Wallet state from a Connect Wallet connector, or your own object. */
  wallet: CheckoutWallet;
  /**
   * Sends the payment. Call `approved` once the visitor has approved it in
   * their wallet, then resolve when the network has confirmed it.
   */
  onPay: (coin: CheckoutCoin, approved: () => void) => Promise<CheckoutReceipt>;
  /** Called when the visitor picks a coin. Swap the wallet here if the coin lives on another kind of chain. */
  onCoinChange?: (coin: CheckoutCoin) => void;
  /** Gets a new amount after `expiresAt`. Update `coins` here. */
  onRefreshPrice?: (coin: CheckoutCoin) => void | Promise<void>;
  /** Other ways to pay, listed above crypto. */
  methods?: CheckoutMethod[];
  /** ID of the method that starts open. @default "crypto" */
  defaultMethod?: string;
  /** What makes up the price, like the item, a discount and tax. Adds a Details button under the price, and prints on the receipt. */
  lines?: CheckoutLine[];
  /** Shows the paid state, for payments that finish outside the card. */
  receipt?: CheckoutReceipt;
  /** Set while a payment from your own `content` is running. Locks the other ways to pay. */
  pending?: boolean;
  /** Additional classes for the card. */
  className?: string;
};

/** True when a wallet is connected, including the wrong-network and signing states. The card then shows the wallet row. */
export function isLinked({ status }: CheckoutWallet) {
  return (
    status === "connected" ||
    status === "wrong-network" ||
    status === "needs-signature" ||
    status === "signing"
  );
}

/** True when the wallet is on another network than the coin. Compares network IDs when both are known. */
export function isWrongNetwork(wallet: CheckoutWallet, coin: CheckoutCoin) {
  return wallet.networkId && coin.networkId
    ? wallet.networkId !== coin.networkId
    : wallet.status === "wrong-network";
}

/** The visitor said no in their wallet. Libraries wrap the reason in `cause`. */
export function isRejection(error: unknown): boolean {
  if (!(error instanceof Object)) return false;
  const { code, name, message, cause, rejected } = error as {
    code?: unknown;
    name?: string;
    message?: string;
    cause?: unknown;
    rejected?: boolean;
  };
  return (
    code === 4001 ||
    rejected === true ||
    name === "UserRejectedRequestError" ||
    /user (rejected|denied|declined|cancell?ed)/i.test(message ?? "") ||
    // Check the wrapped error too. `cause !== error` stops a loop on a self-referencing error.
    (cause !== error && isRejection(cause))
  );
}

/** Shortens a long ID for display, like 0x7a31…f3d8. Short IDs show whole. */
export function shortId(id: string) {
  return id.length > 16 ? `${id.slice(0, 6)}…${id.slice(-4)}` : id;
}
