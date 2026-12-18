"use client";

import { GlassCrackButton } from "@registry/new-york/components/glass-crack-button/glass-crack-button";
import { Hammer } from "lucide-react";
import { DemoHint } from "@/components/docs/DemoHint";

export default function GlassCrackButtonDemo() {
  return (
    <div className="flex flex-col items-center gap-4">
      <GlassCrackButton colors={["#1a3fd0", "#25c8ec", "#e2407a", "#ef2a2a"]}>
        <Hammer className="size-6" strokeWidth={2.25} aria-hidden="true" />
        Tap to crack
      </GlassCrackButton>
      <DemoHint action="click" />
    </div>
  );
}
