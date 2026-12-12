"use client";

import { Suspense } from "react";
import { demos, type DemoName } from "@/generated/demo-map";

export type { DemoName };

export function DemoRenderer({ name }: { name: string }) {
  const Demo = demos[name as DemoName];
  if (!Demo) return null;
  // Demos use React.lazy, not next/dynamic: dynamic puts its lazy child in an
  // array, and React loses that array slot if the child suspends during
  // hydration, shifting every useId below it away from the server's value.
  return (
    <Suspense fallback={<DemoFallback />}>
      <Demo />
    </Suspense>
  );
}

// Shown only when a demo renders on the client before its code has arrived;
// server-rendered demos keep their HTML instead.
function DemoFallback() {
  return (
    <div
      aria-hidden="true"
      className="flex min-h-[inherit] w-full flex-1 items-center justify-center p-8"
    >
      <span className="bg-muted/60 h-24 w-3/4 max-w-md rounded-xl motion-safe:animate-pulse" />
    </div>
  );
}
