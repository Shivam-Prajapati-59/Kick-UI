"use client";

import { useEffect, useRef, useState } from "react";
import { demos, type DemoName } from "@/generated/demo-map";
import { compactPreviewComponents } from "./previews";

export function CatalogPreview({
  slug,
  title,
}: {
  slug: string;
  title: string;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [nearViewport, setNearViewport] = useState(false);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    if (typeof IntersectionObserver === "undefined") {
      const frameId = window.requestAnimationFrame(() => setNearViewport(true));
      return () => window.cancelAnimationFrame(frameId);
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setNearViewport(true);
        } else {
          setNearViewport(false);
        }
      },
      { rootMargin: "200px" },
    );
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  const name = slug as DemoName;
  const Demo = compactPreviewComponents[name] ?? demos[name];
  const showDemo = nearViewport;

  return (
    <div
      ref={frameRef}
      className="relative flex size-full items-center justify-center overflow-hidden"
    >
      {!showDemo ? (
        <span
          className="bg-muted/60 h-24 w-3/4 rounded-xl motion-safe:animate-pulse"
          aria-hidden="true"
        />
      ) : null}
      {showDemo && Demo ? (
        <div className="relative flex size-full items-center justify-center">
          <Demo />
        </div>
      ) : null}
      {!Demo && nearViewport ? (
        <span className="text-muted-foreground text-sm">
          {title} preview unavailable
        </span>
      ) : null}
    </div>
  );
}
