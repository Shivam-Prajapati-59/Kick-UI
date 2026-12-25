import type { KitTab } from "./wallet-kit";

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
