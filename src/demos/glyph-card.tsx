"use client";

import { useState } from "react";
import GlyphCard from "@registry/new-york/components/glyph-card/glyph-card";
import { DemoStateSwitcher } from "./shared/demo-state-switcher";

const STATES = ["ready", "loading", "failed", "disconnected"] as const;

export default function GlyphCardDemo() {
  const [status, setStatus] = useState<(typeof STATES)[number]>("ready");

  return (
    <div className="flex flex-col items-center gap-3">
      <GlyphCard
        chain="Ethereum"
        logo="https://assets.coingecko.com/coins/images/279/large/ethereum.png"
        address="0xB8d54f2a9b7c1d3e5f60718293a4b5c6d7e8563B"
        balance={1248.5}
        token={{
          symbol: "USDC",
          amount: 1248.5,
          value: 1248.5,
          logo: "https://assets.coingecko.com/coins/images/6319/standard/USDC.png",
        }}
        onAdd={() => {}}
        status={status}
        onRetry={() => setStatus("ready")}
        onConnect={() => setStatus("ready")}
      />
      <DemoStateSwitcher value={status} onChange={setStatus} options={STATES} />
    </div>
  );
}
