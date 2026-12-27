import type { ConnectWalletTheme } from "@registry/new-york/components/connect-wallet/connect-wallet-theme";
import {
  brandColors,
  colorList,
  hslToHex,
  KIT_THEMES,
  kitThemeName,
  type KitColors,
} from "./wallet-kit-colors";
import {
  applyLook,
  KIT_LOOKS,
  kitLookName,
  type KitLookName,
} from "./wallet-kit-looks";

export const KIT_PROVIDERS = {
  rainbowkit: "RainbowKit",
  connectkit: "ConnectKit",
  reown: "Reown",
  solana: "Solana",
  privy: "Privy",
} as const;

export type KitProvider = keyof typeof KIT_PROVIDERS;

export type KitTab =
  "looks" | "theme" | "layout" | "text" | "button" | "motion" | "parts";
export const KIT_TABS: Record<KitTab, string> = {
  looks: "Looks",
  theme: "Colors",
  layout: "Layout",
  text: "Text",
  button: "Button",
  motion: "Motion",
  parts: "Parts",
};

type Base = {
  label: string;
  tab: KitTab | "setup";
  for?: readonly KitProvider[];
};
export type KitOption = Base &
  (
    | {
        type: "slider";
        min: number;
        max: number;
        step: number;
        unit?: string;
        value: number;
      }
    | { type: "choice"; options: Record<string, string>; value: string }
    | { type: "switch"; value: boolean }
    | { type: "text"; max: number; value: string }
    | { type: "multi"; options: Record<string, string>; value: string }
  );

/** Every setting. The controls, address, prompt and code all come from here. */
export const KIT_OPTIONS = {
  mode: {
    tab: "theme",
    type: "choice",
    label: "Look",
    options: { light: "Light", dark: "Dark", auto: "Match site" },
    value: "light",
  },
  strength: {
    tab: "theme",
    type: "slider",
    label: "Glow",
    min: 0,
    max: 100,
    step: 5,
    unit: "%",
    value: 100,
  },
  grain: {
    tab: "theme",
    type: "slider",
    label: "Grain",
    min: 0,
    max: 60,
    step: 5,
    unit: "%",
    value: 0,
  },
  border: { tab: "theme", type: "switch", label: "Outline", value: false },
  layout: {
    tab: "layout",
    type: "choice",
    label: "Wallets",
    options: { list: "List", grid: "Grid" },
    value: "list",
  },
  radius: {
    tab: "layout",
    type: "slider",
    label: "Corners",
    min: 0,
    max: 40,
    step: 2,
    unit: "px",
    value: 32,
  },
  width: {
    tab: "layout",
    type: "slider",
    label: "Width",
    min: 340,
    max: 460,
    step: 10,
    unit: "px",
    value: 380,
  },
  max: {
    tab: "layout",
    type: "slider",
    label: "Wallets shown",
    min: 2,
    max: 8,
    step: 1,
    value: 5,
  },
  shadow: {
    tab: "layout",
    type: "choice",
    label: "Shadow",
    options: { none: "None", soft: "Soft", deep: "Deep" },
    value: "deep",
  },
  title: {
    tab: "text",
    type: "text",
    label: "Title",
    max: 40,
    value: "Connect a wallet",
  },
  weight: {
    tab: "text",
    type: "choice",
    label: "Title weight",
    options: { 300: "Light", 400: "Regular", 500: "Medium", 700: "Bold" },
    value: "300",
  },
  label: {
    tab: "text",
    type: "text",
    label: "Button text",
    max: 24,
    value: "Connect Wallet",
  },
  buttonStyle: {
    tab: "button",
    type: "choice",
    label: "Style",
    options: { solid: "Solid", outline: "Outline", glow: "Glow" },
    value: "solid",
  },
  buttonSize: {
    tab: "button",
    type: "choice",
    label: "Size",
    options: { small: "Small", medium: "Medium", large: "Large" },
    value: "medium",
  },
  buttonShape: {
    tab: "button",
    type: "choice",
    label: "Shape",
    options: { follow: "Match", pill: "Pill", square: "Square" },
    value: "follow",
  },
  animation: {
    tab: "motion",
    type: "choice",
    label: "Opens with",
    options: { pop: "Pop", slide: "Slide", fade: "Fade", none: "None" },
    value: "pop",
  },
  speed: {
    tab: "motion",
    type: "slider",
    label: "Speed",
    min: 0.5,
    max: 2,
    step: 0.1,
    unit: "x",
    value: 1,
  },
  overlay: {
    tab: "motion",
    type: "slider",
    label: "Page dimming",
    min: 0,
    max: 90,
    step: 5,
    unit: "%",
    value: 40,
  },
  blur: {
    tab: "motion",
    type: "slider",
    label: "Page blur",
    min: 0,
    max: 20,
    step: 1,
    unit: "px",
    value: 0,
  },
  email: {
    tab: "parts",
    type: "switch",
    label: "Email login",
    for: ["privy"],
    value: true,
  },
  google: {
    tab: "parts",
    type: "switch",
    label: "Google login",
    for: ["privy"],
    value: true,
  },
  signature: {
    tab: "parts",
    type: "switch",
    label: "Ask for a signature",
    for: ["rainbowkit", "connectkit", "reown", "solana"],
    value: false,
  },
  transactions: {
    tab: "parts",
    type: "switch",
    label: "Show transactions",
    value: false,
  },
  terms: { tab: "parts", type: "switch", label: "Terms line", value: false },
  qr: {
    tab: "parts",
    type: "switch",
    label: "QR code on desktop",
    for: ["rainbowkit", "connectkit", "reown"],
    value: true,
  },
  newWallet: {
    tab: "parts",
    type: "switch",
    label: "“I don’t have a wallet” link",
    value: true,
  },
  profile: {
    tab: "parts",
    type: "switch",
    label: "Name and picture",
    for: ["rainbowkit", "connectkit", "reown"],
    value: true,
  },
  balance: { tab: "parts", type: "switch", label: "Balance", value: true },
  networks: {
    tab: "parts",
    type: "switch",
    label: "Network picker",
    for: ["rainbowkit", "connectkit", "reown", "privy"],
    value: true,
  },
  switchWallet: {
    tab: "parts",
    type: "switch",
    label: "Switch wallet",
    for: ["rainbowkit", "connectkit", "reown", "solana"],
    value: true,
  },
  explorer: {
    tab: "parts",
    type: "switch",
    label: "Explorer link",
    value: true,
  },
  glass: { tab: "theme", type: "switch", label: "Glass", value: false },
  titleAlign: {
    tab: "text",
    type: "choice",
    label: "Align",
    options: { left: "Left", center: "Center" },
    value: "left",
  },
  titleSize: {
    tab: "text",
    type: "slider",
    label: "Title size",
    min: 22,
    max: 40,
    step: 1,
    unit: "px",
    value: 34,
  },
  rowHeight: {
    tab: "layout",
    type: "slider",
    label: "Row height",
    min: 48,
    max: 68,
    step: 2,
    unit: "px",
    value: 60,
  },
  logoRadius: {
    tab: "layout",
    type: "slider",
    label: "Logo corners",
    min: 0,
    max: 50,
    step: 2,
    unit: "%",
    value: 28,
  },
  buttonIcon: {
    tab: "button",
    type: "switch",
    label: "Wallet icon",
    value: true,
  },
  buttonBalance: {
    tab: "button",
    type: "switch",
    label: "Show balance",
    value: false,
  },
  buttonWide: {
    tab: "button",
    type: "switch",
    label: "Full width",
    value: false,
  },
  chains: {
    tab: "setup",
    type: "multi",
    label: "Networks",
    options: {
      ethereum: "Ethereum",
      base: "Base",
      arbitrum: "Arbitrum",
      optimism: "OP Mainnet",
      polygon: "Polygon",
    },
    value: "ethereum,base",
    for: ["rainbowkit", "connectkit", "reown", "privy"],
  },
  app: {
    tab: "setup",
    type: "text",
    label: "App name",
    max: 40,
    value: "My App",
    for: ["rainbowkit", "connectkit"],
  },
} as const satisfies Record<string, KitOption>;

export type KitKey = keyof typeof KIT_OPTIONS;

type KitValue<O> = O extends { type: "choice"; options: infer Choices }
  ? `${keyof Choices & (string | number)}`
  : O extends { type: "slider" }
    ? number
    : O extends { type: "switch" }
      ? boolean
      : O extends { type: "multi" }
        ? string
        : string;

export type KitSettings = {
  provider: KitProvider;
  colors: KitColors;
} & { [K in KitKey]: KitValue<(typeof KIT_OPTIONS)[K]> };

export const KIT_KEYS = Object.keys(KIT_OPTIONS) as KitKey[];

/** The settings a look decides. Words, counts, parts and setup stay the visitor's. */
export const LOOK_KEYS = KIT_KEYS.filter(
  (key) =>
    !["setup", "parts"].includes(KIT_OPTIONS[key].tab) &&
    !["title", "label", "max"].includes(key),
);

export const KIT_DEFAULTS = {
  provider: "rainbowkit",
  colors: KIT_THEMES.sunrise,
  ...Object.fromEntries(KIT_KEYS.map((key) => [key, KIT_OPTIONS[key].value])),
} as KitSettings;

/** Whether this setting changes anything with the provider and parts chosen. */
export const kitUses = (settings: KitSettings, key: KitKey) => {
  if (key === "buttonBalance") return settings.balance;
  const providers = (KIT_OPTIONS[key] as KitOption).for;
  return !providers || providers.includes(settings.provider);
};

/** Settings for code and previews, with unsupported parts reset to their defaults. */
export const kitActive = (settings: KitSettings): KitSettings =>
  Object.fromEntries([
    ["provider", settings.provider],
    ["colors", settings.colors],
    ...KIT_KEYS.map((key) => [
      key,
      kitUses(settings, key) ? settings[key] : KIT_DEFAULTS[key],
    ]),
  ]) as KitSettings;

const changedKeys = (settings: KitSettings) =>
  KIT_KEYS.filter(
    (key) => kitUses(settings, key) && settings[key] !== KIT_DEFAULTS[key],
  );

/** What differs from the defaults, in words. */
export const kitChanges = (settings: KitSettings) =>
  changedKeys(settings).map((key) => {
    const option: KitOption = KIT_OPTIONS[key];
    const value = settings[key];
    return {
      label: option.label,
      value:
        option.type === "choice"
          ? option.options[String(value)]
          : option.type === "multi"
            ? String(value)
                .split(",")
                .map((id) => option.options[id])
                .join(", ")
            : option.type === "switch"
              ? value
                ? "on"
                : "off"
              : option.type === "slider"
                ? `${value}${option.unit ?? ""}`
                : JSON.stringify(value),
    };
  });

/** Only what differs from the default look. Undefined when nothing does. */
export function kitTheme(
  settings: KitSettings,
): ConnectWalletTheme | undefined {
  const { colors } = settings;
  const base = KIT_DEFAULTS.colors;
  const pick = <K extends KitKey, T>(
    key: K,
    turn: (value: KitSettings[K]) => T,
  ) => (settings[key] === KIT_DEFAULTS[key] ? undefined : turn(settings[key]));
  const theme: ConnectWalletTheme = {
    mode: pick("mode", (value) => value),
    glass: pick("glass", (value) => value),
    glow: colors.glow.join() === base.glow.join() ? undefined : colors.glow,
    glowStrength: pick("strength", (value) => value / 100),
    grain: pick("grain", (value) => value / 100),
    primary: colors.primary === base.primary ? undefined : colors.primary,
    accent: colors.accent === base.accent ? undefined : colors.accent,
    border: pick("border", () => "rgb(127 127 127 / 0.35)"),
    radius: pick("radius", (value) => value),
    width: pick("width", (value) => value),
    shadow: pick("shadow", (value) => value),
    titleWeight: pick("weight", Number),
    layout: pick("layout", (value) => value),
    overlay: pick("overlay", (value) => value / 100),
    blur: pick("blur", (value) => value),
    animation: pick("animation", (value) => value),
    speed: pick("speed", (value) => value),
    titleAlign: pick("titleAlign", (value) => value),
    titleSize: pick("titleSize", (value) => value),
    rowHeight: pick("rowHeight", (value) => value),
    logoRadius: pick("logoRadius", (value) => value),
    buttonIcon: pick("buttonIcon", (value) => value),
  };
  const set = Object.entries(theme).filter(([, value]) => value !== undefined);
  return set.length ? Object.fromEntries(set) : undefined;
}

const BUTTON = {
  buttonSize: {
    small: "h-9 text-sm",
    medium: "",
    large: "h-[52px] px-5 text-base",
  },
  buttonShape: { follow: "", pill: "rounded-full", square: "rounded-none" },
  buttonStyle: {
    solid: "",
    outline:
      "bg-transparent text-foreground inset-ring inset-ring-border [@media(hover:hover)]:hover:bg-muted",
    glow: "bg-[linear-gradient(100deg,var(--cw-glow-1),var(--cw-glow-2),var(--cw-glow-3))] text-(--cw-ink)",
  },
};

export const kitButtonClass = (settings: KitSettings) =>
  [
    BUTTON.buttonSize[settings.buttonSize],
    BUTTON.buttonShape[settings.buttonShape],
    BUTTON.buttonStyle[settings.buttonStyle],
    ...(settings.buttonWide ? ["w-full"] : []),
  ]
    .filter(Boolean)
    .join(" ") || undefined;

const FIELDS = {
  qr: ["qr"],
  newWallet: ["newWalletUrl"],
  profile: ["displayName", "avatar"],
  balance: ["balance"],
  networks: ["networks"],
  switchWallet: ["canSwitchWallet"],
  explorer: ["explorerUrl"],
} as const;

/** The wallet fields to leave out, for every part that is switched off. */
export const kitHidden = (settings: KitSettings) =>
  (Object.keys(FIELDS) as (keyof typeof FIELDS)[]).flatMap((key) =>
    settings[key] || !kitUses(settings, key) ? [] : [...FIELDS[key]],
  );

/** The address query, without "?". Empty for the defaults. */
export function kitQuery(settings: KitSettings): string {
  const parts: string[] = [];
  if (settings.provider !== KIT_DEFAULTS.provider)
    parts.push(`provider=${settings.provider}`);
  const look = kitLookName(settings);
  const theme = kitThemeName(settings.colors);
  if (look) {
    if (look !== "sunrise") parts.push(`look=${look}`);
  } else if (!theme)
    parts.push(
      `colors=${colorList(settings.colors)
        .map((color) => color.slice(1))
        .join("-")}`,
    );
  else if (theme !== "sunrise") parts.push(`theme=${theme}`);
  for (const key of changedKeys(settings)) {
    if (look && LOOK_KEYS.includes(key)) continue;
    const value = settings[key];
    parts.push(
      `${key}=${
        typeof value === "boolean"
          ? Number(value)
          : encodeURIComponent(value)
              .replaceAll("%2C", ",")
              .replace(
                /[!'()*]/g,
                (character) =>
                  `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
              )
      }`,
    );
  }
  return parts.join("&");
}

/** A slider value on its scale, without long decimals. */
const snap = (
  { min, max, step }: { min: number; max: number; step: number },
  value: number,
) => {
  const inside = Math.min(max, Math.max(min, value));
  return Number((min + Math.round((inside - min) / step) * step).toFixed(2));
};

function parseValue(option: KitOption, raw: string) {
  if (option.type === "choice")
    return Object.hasOwn(option.options, raw) ? raw : undefined;
  if (option.type === "switch")
    return raw === "1" ? true : raw === "0" ? false : undefined;
  if (option.type === "text")
    // One line only: this text ends up in a prompt for a coding agent.
    return (
      Array.from(raw.replace(/[\p{Cc}\p{Zl}\p{Zp}\s]+/gu, " ").trim())
        .slice(0, option.max)
        .join("")
        .trim() || undefined
    );
  if (option.type === "multi") {
    const values = raw.split(",");
    if (
      !values.length ||
      values.some((value) => !Object.hasOwn(option.options, value))
    )
      return undefined;
    return (
      Object.keys(option.options)
        .filter((value) => values.includes(value))
        .join(",") || undefined
    );
  }
  return raw && Number.isFinite(Number(raw))
    ? snap(option, Number(raw))
    : undefined;
}

const parseColors = (value: string | null): KitColors | undefined => {
  if (!value || !/^[0-9a-f]{6}(-[0-9a-f]{6}){4}$/i.test(value))
    return undefined;
  const [top, left, bottom, primary, accent] = value
    .toLowerCase()
    .split("-")
    .map((color) => `#${color}`);
  return { glow: [top, left, bottom], primary, accent };
};

/** Anyone can write an address, so everything unknown falls back. */
export function parseKitQuery(search: string): KitSettings {
  const query = new URLSearchParams(search);
  const provider = query.get("provider") ?? "";
  const theme = query.get("theme") ?? "";
  const look = query.get("look") ?? "";
  const values = KIT_KEYS.flatMap((key) => {
    const raw = query.get(key);
    const value = raw === null ? undefined : parseValue(KIT_OPTIONS[key], raw);
    return value === undefined ? [] : [[key, value]];
  });
  const start = Object.hasOwn(KIT_LOOKS, look)
    ? applyLook(KIT_DEFAULTS, look as KitLookName)
    : KIT_DEFAULTS;
  return {
    ...start,
    ...Object.fromEntries(values),
    ...(Object.hasOwn(KIT_PROVIDERS, provider) && { provider }),
    colors:
      parseColors(query.get("colors")) ??
      (Object.hasOwn(KIT_THEMES, theme)
        ? KIT_THEMES[theme as keyof typeof KIT_THEMES]
        : start.colors),
  } as KitSettings;
}

/** Invalid, unknown, or unsupported query choices for an agent to report. */
export function kitIgnored(search: string): string[] {
  const query = new URLSearchParams(search);
  const settings = parseKitQuery(search);
  const entries: string[] = [];
  for (const [key, raw] of query) {
    if (["look", "theme", "colors", "provider", "setup"].includes(key)) {
      if (key === "provider" && !Object.hasOwn(KIT_PROVIDERS, raw))
        entries.push(`${key}=${raw} (unknown)`);
      if (key === "theme" && !Object.hasOwn(KIT_THEMES, raw))
        entries.push(`${key}=${raw} (unknown)`);
      if (key === "look" && !Object.hasOwn(KIT_LOOKS, raw))
        entries.push(`${key}=${raw} (unknown)`);
      if (key === "colors" && raw && !parseColors(raw))
        entries.push(`${key}=${raw} (invalid colors)`);
      continue;
    }
    if (!Object.hasOwn(KIT_OPTIONS, key)) {
      entries.push(`${key} (unknown)`);
      continue;
    }
    const option = KIT_OPTIONS[key as KitKey] as KitOption;
    if (parseValue(option, raw) === undefined)
      entries.push(
        `${key}=${raw} (${option.type === "slider" ? "not a number" : "invalid"})`,
      );
    else if (!kitUses(settings, key as KitKey))
      entries.push(
        key === "buttonBalance"
          ? `${key} (needs balance=1)`
          : `${key} (not for ${KIT_PROVIDERS[settings.provider]})`,
      );
  }
  return entries
    .slice(0, 10)
    .map((entry) => entry.replace(/[\p{Cc}`]/gu, "").slice(0, 40));
}

/** A new random look. Provider, texts and parts stay as they are. */
export function shuffleKit(settings: KitSettings): KitSettings {
  const from = <T>(list: readonly T[]) =>
    list[Math.floor(Math.random() * list.length)];
  const between = (
    key: "strength" | "grain" | "radius",
    a: number,
    b: number,
  ) => snap(KIT_OPTIONS[key], a + Math.random() * (b - a));
  return {
    ...settings,
    colors: brandColors(hslToHex(Math.random() * 360, 72, 42)),
    mode: from(["light", "dark"]),
    strength: between("strength", 60, 100),
    grain: between("grain", 0, 30),
    radius: between("radius", 0, 40),
    layout: from(["list", "grid"]),
    weight: from(["300", "400", "500"]),
    buttonStyle: from(["solid", "outline", "glow"]),
    buttonShape: from(["follow", "pill"]),
  };
}
