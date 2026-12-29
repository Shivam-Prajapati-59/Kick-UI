"use client";

import CryptoCheckoutDemo from "@/demos/crypto-checkout";

export default function CryptoCheckoutPreview() {
  return (
    <div
      aria-hidden="true"
      inert
      className="w-[380px] shrink-0 scale-[0.45] lg:scale-[0.32]"
    >
      <CryptoCheckoutDemo still />
    </div>
  );
}
