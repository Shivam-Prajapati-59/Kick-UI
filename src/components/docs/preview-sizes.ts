export type PreviewViewport = "desktop" | "tablet" | "mobile";

// Reserve space before an iframe loads so its content never changes the
// height of the component page after the preview becomes visible.
const previewHeights: Record<
  string,
  Partial<Record<PreviewViewport, number>>
> = {
  "animated-list": { desktop: 480, tablet: 480, mobile: 470 },
  "card-stack": { desktop: 580, tablet: 580, mobile: 560 },
  "feature-showcase": { desktop: 608, tablet: 608, mobile: 1120 },
  "bridge-hero": { desktop: 620, tablet: 620, mobile: 600 },
  "pill-card": { desktop: 540, tablet: 540, mobile: 520 },
  "gel-button": { desktop: 260, tablet: 260, mobile: 260 },
  "stardust-button": { desktop: 260, tablet: 260, mobile: 260 },
  "pixel-button": { desktop: 260, tablet: 260, mobile: 260 },
  "pixel-image": { desktop: 600, tablet: 600, mobile: 420 },
  "perspective-grid": { desktop: 600, tablet: 600, mobile: 630 },
  "trading-chart": { desktop: 600, tablet: 650, mobile: 680 },
  "candlestick-chart": { desktop: 592, tablet: 592, mobile: 664 },
  "price-chart": { desktop: 680, tablet: 680, mobile: 700 },
  "order-book": { desktop: 580, tablet: 580, mobile: 580 },
  "deposit-modal": { desktop: 500, tablet: 500, mobile: 520 },
  "embedded-wallet": { desktop: 720, tablet: 720, mobile: 760 },
  "connect-wallet": { desktop: 640, tablet: 640, mobile: 600 },
  "wallet-card": { desktop: 600, tablet: 600, mobile: 580 },
  "secret-phrase-card": { desktop: 560, tablet: 560, mobile: 680 },
  "crypto-checkout": { desktop: 608, tablet: 608, mobile: 744 },
  "crypto-pricing": { desktop: 608, tablet: 620, mobile: 2140 },
  "glyph-card": { desktop: 420, tablet: 420, mobile: 420 },
  "folder-card": { desktop: 960, tablet: 960, mobile: 1360 },
  "route-tracker": { desktop: 520, tablet: 520, mobile: 620 },
  "swap-panel": { desktop: 764, tablet: 764, mobile: 804 },
  "snap-swap": { desktop: 760, tablet: 760, mobile: 820 },
  "transaction-toast": { desktop: 640, tablet: 640, mobile: 900 },
  "vault-carousel": { desktop: 752, tablet: 752, mobile: 816 },
  "holder-testimonials": { desktop: 600, tablet: 600, mobile: 720 },
  "scroll-card": { desktop: 544, tablet: 544, mobile: 544 },
  "wave-carousel": { desktop: 640, tablet: 640, mobile: 600 },
  "curved-gallery": { desktop: 640, tablet: 600, mobile: 480 },
  "nft-carousel": { desktop: 640, tablet: 560, mobile: 520 },
};

// Whole page sections are taller than a screen, so the docs frame shows them
// scaled down: `wide` for frames of 800px and up, `narrow` below that.
export const previewScales: Record<string, { wide: number; narrow: number }> = {
  "crypto-pricing": { wide: 0.68, narrow: 0.6 },
  "feature-showcase": { wide: 0.78, narrow: 0.63 },
  "perspective-grid": { wide: 0.82, narrow: 0.82 },
};

import { componentIndex } from "@/generated/component-index";

export function getPreviewHeight(
  slug: string,
  viewport: PreviewViewport,
  fullPreview: boolean,
) {
  const isTemplate = componentIndex.some(
    (item) => item.slug === slug && (item.category as string) === "templates",
  );
  if (isTemplate) return viewport === "mobile" ? 1100 : 900;
  const height = previewHeights[slug]?.[viewport];
  if (height != null) return height;
  if (fullPreview) return 640;
  return 350;
}
