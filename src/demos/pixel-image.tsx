"use client";

import PixelImage from "@registry/new-york/components/pixel-image/pixel-image";

export default function PixelImageDemo() {
  return (
    <PixelImage
      defaultImage="/assets/nfts/noun-420.svg"
      hoverImage="/assets/nfts/noun-777.svg"
      alt="Pixel art characters from the Nouns collection"
    />
  );
}
