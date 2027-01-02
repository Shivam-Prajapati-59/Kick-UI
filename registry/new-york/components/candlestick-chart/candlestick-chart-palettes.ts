/**
 * Up and down colours for light and dark mode, as classes that set the chart's
 * CSS variables. To add your own palette, copy a line and change the colours.
 */
export const candlePalettes = {
  neon: "[--cc-up:#008a65] [--cc-down:#e11d48] dark:[--cc-up:#00e5a8] dark:[--cc-down:#ff4d6d]",
  pastel:
    "[--cc-up:#0f6b52] [--cc-down:#db5c7a] dark:[--cc-up:#7ee7c5] dark:[--cc-down:#f28ca0]",
  cyber:
    "[--cc-up:#7c3aed] [--cc-down:#db2777] dark:[--cc-up:#a78bfa] dark:[--cc-down:#f472b6]",
  mono: "[--cc-up:#18181b] [--cc-down:#7a808c] dark:[--cc-up:#eaeaea] dark:[--cc-down:#6b7280]",
  ocean:
    "[--cc-up:#0284c7] [--cc-down:#1e3a8a] dark:[--cc-up:#38bdf8] dark:[--cc-down:#2563eb]",
  sunset:
    "[--cc-up:#b7791f] [--cc-down:#9f1239] dark:[--cc-up:#fbbf24] dark:[--cc-down:#fb7185]",
  gold: "[--cc-up:#a67c00] [--cc-down:#5c3a1e] dark:[--cc-up:#d4af37] dark:[--cc-down:#8b5e3c]",
} as const;

export type CandlePalette = keyof typeof candlePalettes;
