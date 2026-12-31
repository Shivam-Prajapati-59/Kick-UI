"use client";

import CryptoPricingDemo from "@/demos/crypto-pricing";

export default function CryptoPricingPreview() {
  return (
    <div
      aria-hidden="true"
      inert
      className="w-[960px] shrink-0 scale-[0.34] lg:scale-[0.22]"
    >
      <CryptoPricingDemo still />
    </div>
  );
}
