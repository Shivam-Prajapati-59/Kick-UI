"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import type { WalletConnection } from "./connect-wallet-parts";

export type RecentWallet = {
  name: string;
  icon?: string;
  address?: string;
  displayName?: string;
};

const KEY = "connect-wallet-recent";
const subscribe = () => () => {};

// Blocked storage only costs the "Recent" label and the early address.
function read() {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}
function parse(saved: string | null): RecentWallet | undefined {
  try {
    const wallet = saved && JSON.parse(saved);
    if (typeof wallet?.name !== "string") return;
    if (
      wallet.displayName !== undefined &&
      typeof wallet.displayName !== "string"
    )
      delete wallet.displayName;
    return wallet;
  } catch {}
}
function write(wallet: RecentWallet) {
  try {
    localStorage.setItem(KEY, JSON.stringify(wallet));
  } catch {}
}

export const recentWallet = () => parse(read());

/** Clears the saved address but keeps the wallet's name and logo. */
export function forgetAddress() {
  const { name, icon } = parse(read()) ?? {};
  if (name) write({ name, icon });
}

/**
 * Remembers the wallet that connects here. Returns it while the provider still
 * checks a returning visitor, so the button does not ask them to connect.
 */
export function useReturningWallet({
  status,
  wallet,
  wallets,
  address,
  displayName,
}: WalletConnection) {
  // An email login is not in the list, and its name is nobody else's business.
  const listed =
    status === "connected" && wallets.find(({ name }) => name === wallet?.name);
  const now = listed
    ? JSON.stringify({
        name: listed.name,
        icon: listed.icon,
        address,
        displayName,
      })
    : status === "disconnected"
      ? ""
      : undefined;
  // Already connected on mount still has to be saved, already disconnected not.
  const before = useRef(now ? undefined : now);
  useEffect(() => {
    if (now === undefined || now === before.current) return;
    // Some providers say "disconnected" for a moment before they reconnect.
    const timer = setTimeout(
      () => {
        before.current = now;
        if (now) write(JSON.parse(now));
        else forgetAddress();
      },
      now ? 0 : 1000,
    );
    return () => clearTimeout(timer);
  }, [now]);

  const saved = useSyncExternalStore(subscribe, read, () => null);
  const known = status === "checking" ? parse(saved) : undefined;
  return known?.address ? known : undefined;
}
