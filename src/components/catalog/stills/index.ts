import type { ComponentType } from "react";
import type { DemoName } from "@/generated/demo-map";
import { AnimatedListStill } from "./AnimatedListStill";

import { CardStackStill } from "./CardStackStill";
import { CursorWebFluidStill } from "./CursorWebFluidStill";
import { DepositModalStill } from "./DepositModalStill";
import { EmbeddedWalletStill } from "./EmbeddedWalletStill";
import { FolderCardStill } from "./FolderCardStill";
import { GlyphCardStill } from "./GlyphCardStill";
import { HolderTestimonialsStill } from "./HolderTestimonialsStill";
import { MagDockStill } from "./MagDockStill";
import { NftCarouselStill } from "./NftCarouselStill";
import { OrderBookStill } from "./OrderBookStill";
import { FeatureShowcaseStill } from "./FeatureShowcaseStill";
import { PerspectiveGridStill } from "./PerspectiveGridStill";
import { PerpsLandingStill } from "./PerpsLandingStill";
import { PillCardStill } from "./PillCardStill";
import { PixelImageStill } from "./PixelImageStill";
import { RouteTrackerStill } from "./RouteTrackerStill";
import { ScrollCardStill } from "./ScrollCardStill";
import { SnapSwapStill } from "./SnapSwapStill";
import { SwapPanelStill } from "./SwapPanelStill";
import { TextFocusStill } from "./TextFocusStill";
import { TradingChartStill } from "./TradingChartStill";
import { TransactionToastStill } from "./TransactionToastStill";
import { VaultCarouselStill } from "./VaultCarouselStill";
import { WaveCarouselStill } from "./WaveCarouselStill";
import { VenueSelectorStill } from "./VenueSelectorStill";
import { WalletCardStill } from "./WalletCardStill";

export const stillPreviewComponents: Partial<Record<DemoName, ComponentType>> =
  {
    "card-stack": CardStackStill,
    "pill-card": PillCardStill,
    "wallet-card": WalletCardStill,
    "folder-card": FolderCardStill,
    "glyph-card": GlyphCardStill,
    "holder-testimonials": HolderTestimonialsStill,
    "mag-dock": MagDockStill,
    "nft-carousel": NftCarouselStill,
    "order-book": OrderBookStill,
    "route-tracker": RouteTrackerStill,
    "animated-list": AnimatedListStill,
    "deposit-modal": DepositModalStill,
    "embedded-wallet": EmbeddedWalletStill,
    "feature-showcase": FeatureShowcaseStill,
    "perspective-grid": PerspectiveGridStill,
    "pixel-image": PixelImageStill,
    "scroll-card": ScrollCardStill,
    "trading-chart": TradingChartStill,
    "transaction-toast": TransactionToastStill,
    "vault-carousel": VaultCarouselStill,
    "wave-carousel": WaveCarouselStill,
    "venue-selector": VenueSelectorStill,
    "swap-panel": SwapPanelStill,
    "snap-swap": SnapSwapStill,
    "cursor-web-fluid": CursorWebFluidStill,
    "text-focus": TextFocusStill,
    "perps-landing": PerpsLandingStill,
  };
