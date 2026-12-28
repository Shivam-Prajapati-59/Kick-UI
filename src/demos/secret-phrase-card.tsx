"use client";

import { useCallback, useState } from "react";
import { SecretPhraseCard } from "@registry/new-york/components/secret-phrase-card/secret-phrase-card";
import { DemoStateSwitcher } from "./shared/demo-state-switcher";

// Obviously fake example words, not a real wallet phrase.
const DEMO_WORDS = [
  "example",
  "words",
  "only",
  "not",
  "a",
  "real",
  "wallet",
  "phrase",
  "never",
  "share",
  "yours",
  "online",
] as const;

const LOCK_COLORS = [
  { name: "Purple", swatch: "oklch(0.49 0.2 302)", value: undefined },
  { name: "Blue", swatch: "oklch(0.55 0.2 260)", value: "oklch(0.55 0.2 260)" },
  { name: "Teal", swatch: "oklch(0.6 0.12 195)", value: "oklch(0.6 0.12 195)" },
  {
    name: "Orange",
    swatch: "oklch(0.66 0.18 50)",
    value: "oklch(0.66 0.18 50)",
  },
  {
    name: "Graphite",
    swatch: "oklch(0.4 0.01 300)",
    value: "oklch(0.4 0.01 300)",
  },
];

const STATES = ["passes", "fails"] as const;

export default function SecretPhraseCardDemo() {
  const [status, setStatus] = useState<(typeof STATES)[number]>("passes");
  const [color, setColor] = useState(LOCK_COLORS[0]);

  // Simulated password or passkey check; fake data only.
  const onReveal = useCallback(
    () =>
      new Promise<readonly string[]>((resolve, reject) =>
        setTimeout(
          () =>
            status === "passes"
              ? resolve(DEMO_WORDS)
              : reject(new Error("Incorrect password")),
          600,
        ),
      ),
    [status],
  );

  return (
    <div className="flex w-full flex-col items-center gap-3">
      <div className="w-full max-w-[420px]">
        <SecretPhraseCard onReveal={onReveal} lockColor={color.value} />
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <DemoStateSwitcher
          value={status}
          onChange={setStatus}
          options={STATES}
        />
        <div role="group" aria-label="Lock colour" className="flex">
          {LOCK_COLORS.map((option) => (
            <button
              key={option.name}
              type="button"
              aria-label={option.name}
              aria-pressed={option === color}
              onClick={() => setColor(option)}
              className="focus-visible:ring-ring group grid size-7 cursor-pointer place-items-center rounded-full outline-none focus-visible:ring-2"
            >
              <span
                className="group-aria-pressed:outline-foreground size-4 rounded-full outline-2 outline-offset-2 outline-transparent"
                style={{ background: option.swatch }}
              />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
