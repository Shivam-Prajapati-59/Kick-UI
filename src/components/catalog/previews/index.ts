import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import type { DemoName } from "@/generated/demo-map";

export type PreviewStage = {
  width: number;
  height: number;
  maxScale: number;
};

export const compactPreviewComponents: Partial<
  Record<DemoName, ComponentType>
> = {
  "gel-button": dynamic(() => import("./GelButtonPreview")),
  "glass-crack-button": dynamic(() => import("./GlassCrackButtonPreview")),
  "stardust-button": dynamic(() => import("./StardustButtonPreview")),
  "pill-button": dynamic(() => import("./PillButtonPreview")),
  "pixel-button": dynamic(() => import("./PixelButtonPreview")),
  "slide-text-button": dynamic(() => import("./SlideTextButtonPreview")),
  "scramble-text": dynamic(() => import("./ScrambleTextPreview")),
};

export const previewStages: Partial<Record<DemoName, PreviewStage>> = {
  "stacked-carousel": { width: 420, height: 230, maxScale: 0.72 },
};
