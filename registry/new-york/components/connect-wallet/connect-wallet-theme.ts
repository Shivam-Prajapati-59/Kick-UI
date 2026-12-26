"use client";

import { useSyncExternalStore, type CSSProperties } from "react";

export type ConnectWalletTheme = {
  /** "auto" follows a `dark` class on the page's html element. @default "light" */
  mode?: "light" | "dark" | "auto";
  /** Three background colors: top right, left, bottom. Adjusted so the text stays readable. */
  glow?: [string, string, string];
  /** How strong the background colors are, 0 to 1. @default 1 */
  glowStrength?: number;
  /** Film grain over the background, 0 to 1. @default 0 */
  grain?: number;
  /** Main buttons. The text on them turns black or white by itself. */
  primary?: string;
  /** The "it worked" color. */
  accent?: string;
  /** Color of a thin line around the pop-up. None by default. */
  border?: string;
  /** Pop-up corners in pixels. Everything inside follows. @default 32 */
  radius?: number;
  /** Pop-up width in pixels on larger screens. @default 380 */
  width?: number;
  /** @default "deep" */
  shadow?: "none" | "soft" | "deep";
  /** Weight of the large titles. @default 300 */
  titleWeight?: number;
  /** Wallet list title alignment. @default "left" */
  titleAlign?: "left" | "center";
  /** Wallet list title size in pixels. @default 34 */
  titleSize?: number;
  /** Wallet row height in pixels. @default 60 */
  rowHeight?: number;
  /** Corner roundness of wallet logos, as a percent. @default 28 */
  logoRadius?: number;
  /** The wallet icon on the button while nobody is connected. @default true */
  buttonIcon?: boolean;
  /** Let the page behind the pop-up show through. @default false */
  glass?: boolean;
  /** Wallets as rows or as tiles. @default "list" */
  layout?: "list" | "grid";
  /** How dark the page behind gets, 0 to 1. */
  overlay?: number;
  /** Blur of the page behind, in pixels. @default 0 */
  blur?: number;
  /** How the pop-up arrives. On phones "pop" is a sheet from below. @default "pop" */
  animation?: "pop" | "slide" | "fade" | "none";
  /** Speed of opening, closing and resizing. 2 is twice as fast. @default 1 */
  speed?: number;
};

const GLOW = ["#f48fca", "#fb9f66", "#eaff7b"];
const DEFAULTS = {
  "--cw-glow-1": "#f48fca",
  "--cw-glow-2": "#fb9f66",
  "--cw-glow-3": "#eaff7b",
  "--cw-base":
    "linear-gradient(180deg, #ecdcdc 0%, #f7bfb0 36%, #f5dfa6 62%, #f3f4c0 100%)",
  "--cw-surface": "#faf2ee",
  "--cw-tint": "#f6e4db",
  "--cw-shadow": "rgb(80 30 20)",
  "--cw-primary": "oklch(14.5% 0 0)",
  "--cw-on-primary": "#fff",
  "--cw-accent": "#d5f53f",
  "--cw-on-accent": "oklch(14.5% 0 0)",
  "--cw-radius": "32px",
  "--cw-ink": "oklch(14.5% 0 0)",
  "--cw-paper": "#fff",
  "--cw-bad": "oklch(50.5% 0.213 27.518)",
  "--cw-glow-strength": "1",
  "--cw-width": "380px",
  "--cw-title": "300",
  "--cw-title-size": "34px",
  "--cw-row-height": "60px",
  "--cw-logo-radius": "28%",
  "--cw-lift": "0 25px 50px -12px rgb(0 0 0 / 0.25)",
};

const DARK = {
  "--cw-ink": "#fafafa",
  "--cw-bad": "#fca5a5",
  "--cw-primary": "#fafafa",
  "--cw-on-primary": "oklch(14.5% 0 0)",
  "--cw-shadow": "rgb(0 0 0)",
};

const LIFT = {
  none: "none",
  soft: "0 12px 32px -12px rgb(0 0 0 / 0.2)",
  deep: DEFAULTS["--cw-lift"],
};

const light = (color: string) => `oklch(from ${color} max(l, 0.76) c h)`;
const deep = (color: string) =>
  `oklch(from ${color} min(l, 0.42) calc(c * 0.8) h)`;
const on = (color: string) =>
  `oklch(from ${color} clamp(0.145, (0.65 - l) * 1000, 1) 0 0)`;

const watchDark = (onChange: () => void) => {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: ["class"] });
  return () => observer.disconnect();
};

/** Whether the pop-up is dark right now. */
export function useDark(mode: ConnectWalletTheme["mode"]) {
  const page = useSyncExternalStore(
    watchDark,
    () => document.documentElement.classList.contains("dark"),
    () => false,
  );
  return mode === "auto" ? page : mode === "dark";
}

/** Every color and shape as CSS variables, on the trigger and the pop-up. */
export function themeStyle(
  theme?: ConnectWalletTheme,
  dark = false,
): CSSProperties {
  const style: Record<string, string> = { ...DEFAULTS, ...(dark && DARK) };
  if (theme?.glow || dark) {
    const glow = theme?.glow ?? GLOW;
    const fit = dark ? deep : light;
    glow.forEach((color, index) => {
      style[`--cw-glow-${index + 1}`] = fit(color);
    });
    style["--cw-base"] =
      "linear-gradient(180deg, color-mix(in oklab, var(--cw-glow-1) 18%, var(--cw-surface)) 0%, color-mix(in oklab, color-mix(in oklab, var(--cw-glow-1), var(--cw-glow-2)) 56%, var(--cw-surface)) 36%, color-mix(in oklab, color-mix(in oklab, var(--cw-glow-2), var(--cw-glow-3)) 60%, var(--cw-surface)) 62%, color-mix(in oklab, var(--cw-glow-3) 40%, var(--cw-surface)) 100%)";
    const mix = (amount: number, base: string) =>
      `color-mix(in oklab, var(--cw-glow-2) ${amount}%, ${base})`;
    if (dark) {
      style["--cw-surface"] = mix(10, "#141416");
      style["--cw-paper"] = mix(12, "#29292e");
      style["--cw-tint"] = mix(20, "#3a3a41");
    } else {
      style["--cw-surface"] = mix(12, "white");
      style["--cw-tint"] = mix(24, "white");
      style["--cw-shadow"] = "oklch(from var(--cw-glow-2) 0.3 0.06 h)";
    }
  }
  if (theme?.primary) {
    // A near-black button would vanish on the dark pop-up.
    const primary = dark
      ? `oklch(from ${theme.primary} max(l, 0.45) c h)`
      : theme.primary;
    style["--cw-primary"] = primary;
    style["--cw-on-primary"] = on(primary);
  }
  if (theme?.accent) {
    style["--cw-accent"] = theme.accent;
    style["--cw-on-accent"] = on(theme.accent);
  }
  if (theme?.radius !== undefined) style["--cw-radius"] = `${theme.radius}px`;
  if (theme?.border !== undefined) style["--cw-border"] = theme.border;
  if (theme?.width !== undefined) style["--cw-width"] = `${theme.width}px`;
  if (theme?.shadow !== undefined) style["--cw-lift"] = LIFT[theme.shadow];
  if (theme?.titleWeight !== undefined)
    style["--cw-title"] = `${theme.titleWeight}`;
  if (theme?.titleSize !== undefined)
    style["--cw-title-size"] = `${theme.titleSize}px`;
  if (theme?.rowHeight !== undefined)
    style["--cw-row-height"] = `${theme.rowHeight}px`;
  if (theme?.logoRadius !== undefined)
    style["--cw-logo-radius"] = `${theme.logoRadius}%`;
  // The pop-up itself carries the color, so the page can shine through.
  if (theme?.glass) style["--cw-base"] = "none";
  if (theme?.glowStrength !== undefined)
    style["--cw-glow-strength"] = `${theme.glowStrength}`;
  return style as CSSProperties;
}

/** Dimming and blur of the page behind. Without either, the classes decide. */
export function overlayStyle(theme?: ConnectWalletTheme): CSSProperties {
  const blur = theme?.blur ? `blur(${theme.blur}px)` : undefined;
  return {
    backgroundColor:
      theme?.overlay === undefined
        ? undefined
        : `rgb(0 0 0 / ${theme.overlay})`,
    WebkitBackdropFilter: blur,
    backdropFilter: blur,
  };
}
