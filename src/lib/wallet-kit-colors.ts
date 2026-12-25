export type KitColors = {
  glow: [string, string, string];
  primary: string;
  accent: string;
};

export const KIT_THEMES = {
  sunrise: {
    glow: ["#f48fca", "#fb9f66", "#eaff7b"],
    primary: "#0a0a0a",
    accent: "#d5f53f",
  },
  ocean: {
    glow: ["#8ec5ff", "#7dd3fc", "#a7f3d0"],
    primary: "#1d4ed8",
    accent: "#5eead4",
  },
  violet: {
    glow: ["#c4b5fd", "#f0abfc", "#a5b4fc"],
    primary: "#6d28d9",
    accent: "#d8b4fe",
  },
  forest: {
    glow: ["#a7f3d0", "#86efac", "#fde68a"],
    primary: "#166534",
    accent: "#bef264",
  },
  candy: {
    glow: ["#f9a8d4", "#c4b5fd", "#93c5fd"],
    primary: "#be185d",
    accent: "#f9a8d4",
  },
  ember: {
    glow: ["#fca5a5", "#fdba74", "#fcd34d"],
    primary: "#9a3412",
    accent: "#fdba74",
  },
  gold: {
    glow: ["#fde68a", "#fcd34d", "#fef3c7"],
    primary: "#292524",
    accent: "#facc15",
  },
  mono: {
    glow: ["#d4d4d8", "#e4e4e7", "#f4f4f5"],
    primary: "#0a0a0a",
    accent: "#18181b",
  },
} satisfies Record<string, KitColors> as Record<
  | "sunrise"
  | "ocean"
  | "violet"
  | "forest"
  | "candy"
  | "ember"
  | "gold"
  | "mono",
  KitColors
>;

export type KitThemeName = keyof typeof KIT_THEMES;

export const colorList = (colors: KitColors) => [
  ...colors.glow,
  colors.primary,
  colors.accent,
];

/** The name of the ready theme these colors match, if any. */
export function kitThemeName(colors: KitColors): KitThemeName | undefined {
  const wanted = colorList(colors).join();
  return (Object.keys(KIT_THEMES) as KitThemeName[]).find(
    (name) => colorList(KIT_THEMES[name]).join() === wanted,
  );
}

function hueOf(hex: string) {
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
  const max = Math.max(r, g, b);
  const range = max - Math.min(r, g, b);
  if (!range) return undefined;
  const sector =
    max === r
      ? (g - b) / range
      : max === g
        ? (b - r) / range + 2
        : (r - g) / range + 4;
  return (sector * 60 + 360) % 360;
}

export function hslToHex(h: number, s: number, l: number) {
  const reach = (s / 100) * Math.min(l / 100, 1 - l / 100);
  const channel = (n: number) => {
    const k = (n + (((h % 360) + 360) % 360) / 30) % 12;
    const value = l / 100 - reach * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(value * 255)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`;
}

/** A whole palette from one brand color. A gray brand gets a gray glow. */
export function brandColors(hex: string): KitColors {
  const hue = hueOf(hex);
  const tone = (shift: number, s: number, l: number) =>
    hslToHex((hue ?? 0) + shift, hue === undefined ? 0 : s, l);
  return {
    glow: [tone(-28, 85, 80), tone(0, 88, 75), tone(42, 85, 78)],
    primary: hex.toLowerCase(),
    accent: tone(42, 90, 72),
  };
}
