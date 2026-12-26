import { KIT_DEFAULTS, LOOK_KEYS, type KitSettings } from "./wallet-kit";
import { colorList, KIT_THEMES } from "./wallet-kit-colors";

export type KitLookName =
  | "sunrise"
  | "midnight"
  | "glass"
  | "minimal"
  | "terminal"
  | "candy"
  | "vault"
  | "grove";

// Looks must not change once published, because links and installs refer to them.
export const KIT_LOOKS: Record<
  KitLookName,
  { label: string; settings: Partial<KitSettings> }
> = {
  sunrise: { label: "Sunrise", settings: {} },
  midnight: {
    label: "Midnight",
    settings: {
      colors: KIT_THEMES.violet,
      mode: "dark",
      strength: 80,
      grain: 15,
      radius: 28,
    },
  },
  glass: {
    label: "Glass",
    settings: {
      colors: KIT_THEMES.ocean,
      glass: true,
      border: true,
      radius: 28,
      overlay: 20,
      shadow: "soft",
    },
  },
  minimal: {
    label: "Minimal",
    settings: {
      colors: KIT_THEMES.mono,
      strength: 0,
      border: true,
      radius: 16,
      shadow: "soft",
      weight: "500",
      titleSize: 24,
      rowHeight: 52,
      buttonIcon: false,
      animation: "fade",
    },
  },
  terminal: {
    label: "Terminal",
    settings: {
      mode: "dark",
      colors: {
        glow: ["#166534", "#14532d", "#052e16"],
        primary: "#4ade80",
        accent: "#4ade80",
      },
      strength: 30,
      border: true,
      radius: 0,
      logoRadius: 0,
      weight: "500",
      titleSize: 26,
      shadow: "none",
      buttonShape: "square",
      animation: "none",
    },
  },
  candy: {
    label: "Candy",
    settings: {
      colors: KIT_THEMES.candy,
      layout: "grid",
      radius: 40,
      logoRadius: 50,
      titleAlign: "center",
      weight: "700",
      titleSize: 30,
      buttonStyle: "glow",
      buttonShape: "pill",
    },
  },
  vault: {
    label: "Vault",
    settings: {
      colors: {
        glow: ["#fbbf24", "#d97706", "#92400e"],
        primary: "#facc15",
        accent: "#facc15",
      },
      mode: "dark",
      strength: 60,
      grain: 25,
      radius: 20,
      weight: "400",
      buttonStyle: "outline",
      animation: "slide",
    },
  },
  grove: {
    label: "Grove",
    settings: {
      colors: KIT_THEMES.forest,
      grain: 40,
      radius: 24,
      shadow: "soft",
      weight: "500",
      titleSize: 30,
      titleAlign: "center",
    },
  },
};

export function applyLook(
  settings: KitSettings,
  name: KitLookName,
): KitSettings {
  const base = { ...settings };
  for (const key of LOOK_KEYS) base[key] = KIT_DEFAULTS[key] as never;
  return {
    ...base,
    colors: KIT_DEFAULTS.colors,
    ...KIT_LOOKS[name].settings,
  };
}

export function kitLookName(settings: KitSettings): KitLookName | undefined {
  return (Object.keys(KIT_LOOKS) as KitLookName[]).find((name) => {
    const look = applyLook(settings, name);
    return (
      colorList(look.colors).join() === colorList(settings.colors).join() &&
      LOOK_KEYS.every((key) => look[key] === settings[key])
    );
  });
}
