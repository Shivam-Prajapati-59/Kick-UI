"use client";

import CurvedGallery, {
  type CurvedGalleryItem,
  type CurvedGallerySize,
} from "@registry/new-york/components/curved-gallery/curved-gallery";

const noun = (
  id: number,
  background: string,
  size: CurvedGallerySize,
): CurvedGalleryItem => ({
  title: `Noun #${id}`,
  image: `/assets/nfts/noun-${id}.svg`,
  href: "#",
  fit: "contain",
  background,
  size,
});

const ITEMS: CurvedGalleryItem[] = [
  { title: "Layers", image: "/assets/dummy/Card1.webp", size: "large" },
  noun(7, "#ffb3c7", "small"),
  noun(12, "#ffd28a", "wide"),
  noun(23, "#b8f2a6", "small"),
  noun(41, "#9ee7ff", "large"),
  noun(58, "#c6b6ff", "small"),
  { title: "Cube", image: "/assets/dummy/Card2.webp", size: "tall" },
  noun(77, "#ffa98f", "small"),
  noun(96, "#8ff0d6", "wide"),
  noun(118, "#f7f08a", "small"),
  noun(142, "#ffb3c7", "large"),
  noun(177, "#ffd28a", "small"),
  { title: "Sphere", image: "/assets/dummy/Card3.webp", size: "large" },
  noun(203, "#b8f2a6", "small"),
  noun(256, "#9ee7ff", "wide"),
  noun(311, "#c6b6ff", "small"),
  noun(369, "#ffa98f", "large"),
  noun(420, "#8ff0d6", "small"),
  { title: "Pyramid", image: "/assets/dummy/Card4.webp", size: "tall" },
  noun(488, "#f7f08a", "small"),
  noun(555, "#ffb3c7", "wide"),
  noun(640, "#ffd28a", "small"),
  noun(777, "#b8f2a6", "large"),
  noun(901, "#9ee7ff", "small"),
];

export default function CurvedGalleryDemo() {
  return <CurvedGallery items={ITEMS} radius={560} />;
}
