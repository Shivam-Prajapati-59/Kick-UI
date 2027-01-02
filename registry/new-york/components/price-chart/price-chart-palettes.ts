/**
 * Up and down colours for light and dark mode, as classes that set the chart's
 * CSS variables. To add your own palette, copy a line and change the colours.
 */
export const pricePalettes = {
  // The only one with its own line colour; the others colour the line by trend.
  ember:
    "[--pc-line:#e8490f] [--pc-on:#fff] [--pc-up:#04875f] [--pc-down:#d92d4a] dark:[--pc-line:#f2572b] dark:[--pc-up:#05b684] dark:[--pc-down:#ff4d6d]",
  neon: "[--pc-up:#008a65] [--pc-down:#e11d48] dark:[--pc-up:#00e5a8] dark:[--pc-down:#ff4d6d]",
  pastel:
    "[--pc-up:#0f6b52] [--pc-down:#db5c7a] dark:[--pc-up:#7ee7c5] dark:[--pc-down:#f28ca0]",
  cyber:
    "[--pc-up:#7c3aed] [--pc-down:#db2777] dark:[--pc-up:#a78bfa] dark:[--pc-down:#f472b6]",
  mono: "[--pc-up:#18181b] [--pc-down:#7a808c] dark:[--pc-up:#eaeaea] dark:[--pc-down:#6b7280]",
  ocean:
    "[--pc-up:#0284c7] [--pc-down:#1e3a8a] dark:[--pc-up:#38bdf8] dark:[--pc-down:#2563eb]",
  sunset:
    "[--pc-up:#b7791f] [--pc-down:#9f1239] dark:[--pc-up:#fbbf24] dark:[--pc-down:#fb7185]",
  gold: "[--pc-up:#a67c00] [--pc-down:#5c3a1e] dark:[--pc-up:#d4af37] dark:[--pc-down:#8b5e3c]",
} as const;

export type PricePalette = keyof typeof pricePalettes;
