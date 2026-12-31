import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import type { DemoName } from "@/generated/demo-map";

export const compactPreviewComponents: Partial<
  Record<DemoName, ComponentType>
> = {
  "gel-button": dynamic(() => import("./GelButtonPreview")),
  "secret-phrase-card": dynamic(() => import("./SecretPhraseCardPreview")),
  "crypto-checkout": dynamic(() => import("./CryptoCheckoutPreview")),
  "crypto-pricing": dynamic(() => import("./CryptoPricingPreview")),
  "glass-crack-button": dynamic(() => import("./GlassCrackButtonPreview")),
  "stardust-button": dynamic(() => import("./StardustButtonPreview")),
  "pill-button": dynamic(() => import("./PillButtonPreview")),
  "pixel-button": dynamic(() => import("./PixelButtonPreview")),
  "slide-text-button": dynamic(() => import("./SlideTextButtonPreview")),
  "scramble-text": dynamic(() => import("./ScrambleTextPreview")),
};
