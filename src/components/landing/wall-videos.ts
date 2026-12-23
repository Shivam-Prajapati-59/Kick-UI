import type { PreviewVideo } from "@/generated/preview-videos";

/**
 * Recordings made only for the homepage wall, in `public/previews/wall/`: for
 * components whose catalog card is a live demo, and for boxes where the catalog's
 * 4:3 recording would be cut off.
 */
export const wallVideos: Record<string, PreviewVideo> = {
  "feature-showcase": {
    width: 500,
    height: 604,
    light: {
      poster: "feature-showcase-light.bd69f08f.webp",
      webm: "feature-showcase-light.c943028d.webm",
      mp4: "feature-showcase-light.c5615802.mp4",
    },
    dark: {
      poster: "feature-showcase-dark.43f3e6b1.webp",
      webm: "feature-showcase-dark.d7fe99f1.webm",
      mp4: "feature-showcase-dark.36539259.mp4",
    },
  },
  "nft-carousel": {
    width: 1000,
    height: 396,
    light: {
      poster: "nft-carousel-light.607d71b7.webp",
      webm: "nft-carousel-light.3bbd45e1.webm",
      mp4: "nft-carousel-light.5733e19a.mp4",
    },
    dark: {
      poster: "nft-carousel-dark.49866d17.webp",
      webm: "nft-carousel-dark.aa357de6.webm",
      mp4: "nft-carousel-dark.c2bdc007.mp4",
    },
  },
  "perspective-grid": {
    width: 1000,
    height: 396,
    light: {
      poster: "perspective-grid-light.bbf594fe.webp",
      webm: "perspective-grid-light.79e3c0f7.webm",
      mp4: "perspective-grid-light.4ec9eee8.mp4",
    },
    dark: {
      poster: "perspective-grid-dark.bc353aa7.webp",
      webm: "perspective-grid-dark.cfa009e2.webm",
      mp4: "perspective-grid-dark.c48809ed.mp4",
    },
  },
  "vault-carousel": {
    width: 1000,
    height: 396,
    light: {
      poster: "vault-carousel-light.54b234ab.webp",
      webm: "vault-carousel-light.f7b77f3f.webm",
      mp4: "vault-carousel-light.e2951d23.mp4",
    },
    dark: {
      poster: "vault-carousel-dark.694929be.webp",
      webm: "vault-carousel-dark.916566e1.webm",
      mp4: "vault-carousel-dark.a9f1f728.mp4",
    },
  },
  "gel-button": {
    width: 600,
    height: 226,
    light: {
      poster: "gel-button-light.1a24fc37.webp",
      webm: "gel-button-light.1a26f1f5.webm",
      mp4: "gel-button-light.0b4df119.mp4",
    },
    dark: {
      poster: "gel-button-dark.48c299bd.webp",
      webm: "gel-button-dark.231a3538.webm",
      mp4: "gel-button-dark.d02f9959.mp4",
    },
  },
  "glass-crack-button": {
    width: 600,
    height: 226,
    light: {
      poster: "glass-crack-button-light.3494d7ca.webp",
      webm: "glass-crack-button-light.8493d2d2.webm",
      mp4: "glass-crack-button-light.b9ddf962.mp4",
    },
    dark: {
      poster: "glass-crack-button-dark.93c91f88.webp",
      webm: "glass-crack-button-dark.a18a98a7.webm",
      mp4: "glass-crack-button-dark.bcd39215.mp4",
    },
  },
  "pill-button": {
    width: 600,
    height: 226,
    light: {
      poster: "pill-button-light.3adeadad.webp",
      webm: "pill-button-light.50b398c7.webm",
      mp4: "pill-button-light.8dcaf4e5.mp4",
    },
    dark: {
      poster: "pill-button-dark.54353a54.webp",
      webm: "pill-button-dark.44794e81.webm",
      mp4: "pill-button-dark.f077fae4.mp4",
    },
  },
  "pixel-button": {
    width: 600,
    height: 226,
    light: {
      poster: "pixel-button-light.45f84c9f.webp",
      webm: "pixel-button-light.1a13270e.webm",
      mp4: "pixel-button-light.65b24c8d.mp4",
    },
    dark: {
      poster: "pixel-button-dark.b86b4346.webp",
      webm: "pixel-button-dark.be07be10.webm",
      mp4: "pixel-button-dark.47fc7e56.mp4",
    },
  },
  "scramble-text": {
    width: 600,
    height: 226,
    light: {
      poster: "scramble-text-light.d1861a81.webp",
      webm: "scramble-text-light.9c39aa3f.webm",
      mp4: "scramble-text-light.1ad43869.mp4",
    },
    dark: {
      poster: "scramble-text-dark.cfdef23e.webp",
      webm: "scramble-text-dark.11a354d0.webm",
      mp4: "scramble-text-dark.dbf33c3a.mp4",
    },
  },
  "slide-text-button": {
    width: 600,
    height: 226,
    light: {
      poster: "slide-text-button-light.53ba535c.webp",
      webm: "slide-text-button-light.a47f9066.webm",
      mp4: "slide-text-button-light.27ce6095.mp4",
    },
    dark: {
      poster: "slide-text-button-dark.df65625e.webp",
      webm: "slide-text-button-dark.811ccf05.webm",
      mp4: "slide-text-button-dark.99ea499d.mp4",
    },
  },
  "stardust-button": {
    width: 600,
    height: 226,
    light: {
      poster: "stardust-button-light.66a28ada.webp",
      webm: "stardust-button-light.9d871e57.webm",
      mp4: "stardust-button-light.9733be4d.mp4",
    },
    dark: {
      poster: "stardust-button-dark.14a61b0f.webp",
      webm: "stardust-button-dark.96b744cc.webm",
      mp4: "stardust-button-dark.795e8dcc.mp4",
    },
  },
  "text-focus": {
    width: 600,
    height: 226,
    light: {
      poster: "text-focus-light.a1425fdc.webp",
      webm: "text-focus-light.07f2a3e6.webm",
      mp4: "text-focus-light.75bb00d2.mp4",
    },
    dark: {
      poster: "text-focus-dark.bb563197.webp",
      webm: "text-focus-dark.e627e6d9.webm",
      mp4: "text-focus-dark.05e11dad.mp4",
    },
  },
  "transaction-toast": {
    width: 1000,
    height: 604,
    light: {
      poster: "transaction-toast-light.a26fba22.webp",
      webm: "transaction-toast-light.1805c221.webm",
      mp4: "transaction-toast-light.32a913ac.mp4",
    },
    dark: {
      poster: "transaction-toast-dark.cfd829f2.webp",
      webm: "transaction-toast-dark.77cf6632.webm",
      mp4: "transaction-toast-dark.cd1eebd7.mp4",
    },
  },
  "venue-selector": {
    width: 600,
    height: 476,
    light: {
      poster: "venue-selector-light.4be4cad5.webp",
      webm: "venue-selector-light.059312b3.webm",
      mp4: "venue-selector-light.13023015.mp4",
    },
    dark: {
      poster: "venue-selector-dark.7c35101c.webp",
      webm: "venue-selector-dark.5aa04a07.webm",
      mp4: "venue-selector-dark.8a3921fe.mp4",
    },
  },
};
