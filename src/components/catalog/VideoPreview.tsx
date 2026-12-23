"use client";

import { useEffect, useRef, useState } from "react";
import { useTheme } from "next-themes";
import type { PreviewVideo } from "@/generated/preview-videos";
import { cn } from "@/lib/utils";

const THEMES = ["light", "dark"] as const;
type Theme = (typeof THEMES)[number];

/**
 * A poster at rest, and a muted looping capture of the real component on
 * hover (fine pointer) or while in view (touch). The video mounts only after
 * first intent, so cards whose preview is never touched download nothing more.
 * A parent that passes `playing` decides instead, and hover still plays it.
 */
export function VideoPreview({
  slug,
  title,
  video,
  playing,
}: {
  slug: string;
  title: string;
  video: PreviewVideo;
  playing?: boolean;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const videoRefs = useRef<Partial<Record<Theme, HTMLVideoElement | null>>>({});
  const [mounted, setMounted] = useState(false);
  const [active, setActive] = useState(false);
  const [started, setStarted] = useState<Partial<Record<Theme, boolean>>>({});
  const { resolvedTheme } = useTheme();
  const controlled = playing !== undefined;
  const play = active || Boolean(playing);
  if (play && !mounted) setMounted(true);

  // Pointer / visibility intent. Reduced motion never mounts a video.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const card = root.closest("article") ?? root;
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    let observer: IntersectionObserver | null = null;
    // Touch: start only after the card rests in view, so a fast scroll past
    // dozens of cards does not download their videos.
    let dwell = 0;

    const enter = () => setActive(true);
    const leave = () => setActive(false);
    const intersect = (entries: IntersectionObserverEntry[]) => {
      const entry = entries[entries.length - 1];
      if (!entry) return;
      window.clearTimeout(dwell);
      if (entry.isIntersecting && entry.intersectionRatio >= 0.6) {
        dwell = window.setTimeout(enter, 400);
      } else {
        setActive(false);
      }
    };

    const sync = () => {
      card.removeEventListener("pointerenter", enter);
      card.removeEventListener("pointerleave", leave);
      observer?.disconnect();
      observer = null;
      window.clearTimeout(dwell);
      setActive(false);
      if (finePointer.matches) {
        card.addEventListener("pointerenter", enter);
        card.addEventListener("pointerleave", leave);
      } else if (!controlled && typeof IntersectionObserver !== "undefined") {
        observer = new IntersectionObserver(intersect, { threshold: [0.6] });
        observer.observe(root);
      }
    };
    sync();
    finePointer.addEventListener("change", sync);
    return () => {
      window.clearTimeout(dwell);
      finePointer.removeEventListener("change", sync);
      card.removeEventListener("pointerenter", enter);
      card.removeEventListener("pointerleave", leave);
      observer?.disconnect();
    };
  }, [controlled]);

  // Play only the theme on screen; keep paused frames.
  useEffect(() => {
    if (!mounted) return;
    for (const theme of THEMES) {
      const element = videoRefs.current[theme];
      if (!element) continue;
      if (play && theme === (resolvedTheme === "dark" ? "dark" : "light")) {
        element.play().catch(() => {});
      } else {
        element.pause();
      }
    }
  }, [mounted, play, resolvedTheme]);

  return (
    <div ref={rootRef} className="absolute inset-0">
      {THEMES.map((theme) => (
        <div
          key={theme}
          className={cn(
            "relative size-full",
            theme === "light" ? "block dark:hidden" : "hidden dark:block",
          )}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/previews/${slug}/${video[theme].poster}`}
            alt={`${title} preview`}
            width={video.width}
            height={video.height}
            loading="lazy"
            decoding="async"
            className="size-full object-cover"
          />
          {mounted ? (
            <video
              ref={(element) => {
                videoRefs.current[theme] = element;
              }}
              muted
              loop
              playsInline
              preload="none"
              aria-hidden="true"
              onPlaying={() =>
                setStarted((current) => ({ ...current, [theme]: true }))
              }
              className={cn(
                "absolute inset-0 size-full object-cover transition-opacity duration-150",
                started[theme] ? "opacity-100" : "opacity-0",
              )}
            >
              <source
                src={`/previews/${slug}/${video[theme].webm}`}
                type="video/webm"
              />
              <source
                src={`/previews/${slug}/${video[theme].mp4}`}
                type="video/mp4"
              />
            </video>
          ) : null}
        </div>
      ))}
    </div>
  );
}
