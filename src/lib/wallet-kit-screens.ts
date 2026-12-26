import type { KitKey, KitTab } from "./wallet-kit";

/** The screens the Wallet Kit preview can show. */
export const KIT_SCREENS = {
  wallets: "Wallets",
  connecting: "Opening",
  sign: "Sign in",
  connected: "Connected",
  sending: "Sending",
  error: "Error",
  button: "Button",
} as const;

export type KitScreen = keyof typeof KIT_SCREENS;

/** The button hides behind the pop-up, so its tab shows it alone. */
export const screenForTab = (tab: KitTab, now: KitScreen): KitScreen =>
  tab === "button" ? "button" : now === "button" ? "wallets" : now;

const SCREEN_FOR_PART: Partial<Record<KitKey, KitScreen>> = {
  profile: "connected",
  balance: "connected",
  networks: "connected",
  switchWallet: "connected",
  explorer: "connected",
  terms: "wallets",
  qr: "wallets",
  newWallet: "wallets",
  email: "wallets",
  google: "wallets",
};

/** The screen where a changed setting can be seen, if it is not on all of them. */
export const screenForPart = (key: KitKey, value: unknown) =>
  // These two screens always show the step itself, so "off" is seen elsewhere.
  key === "signature"
    ? value
      ? "sign"
      : "wallets"
    : key === "transactions"
      ? value
        ? "sending"
        : "connected"
      : SCREEN_FOR_PART[key];
