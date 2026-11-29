"use client";

import { Moon, Sun } from "lucide-react";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { useTheme } from "next-themes";

import { cn } from "@/lib/utils";

/**
 * Floating light/dark switch for a top-level /preview page. Hidden inside
 * the docs iframe (PreviewThemeSync follows the host there) and whenever
 * `?t=` marks a scripted capture, so screenshots never include it.
 *
 * Renders hidden so the first client paint matches the server; the effect
 * reveals it with a DOM update instead of a state-driven re-render.
 */
const subscribeNoop = () => () => {};

export function PreviewThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    if (window.parent !== window) return;
    if (new URLSearchParams(window.location.search).has("t")) return;
    root.style.display = "flex";
  }, []);

  // next-themes only knows the theme on the client. Until hydration is done,
  // render the same neutral markup the server sent, then switch.
  const mounted = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );
  const dark = mounted && resolvedTheme === "dark";
  const light = mounted && !dark;
  const itemClass = (active: boolean) =>
    cn(
      "rounded-full p-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
      active
        ? "bg-accent text-foreground"
        : "text-muted-foreground hover:text-foreground",
    );

  return (
    <div
      ref={rootRef}
      style={{ display: "none" }}
      className="border-border bg-background/90 fixed right-4 bottom-4 z-[100] items-center gap-1 rounded-full border p-1 shadow-sm backdrop-blur"
    >
      <button
        type="button"
        aria-label="Light theme"
        aria-pressed={light}
        onClick={() => setTheme("light")}
        className={itemClass(light)}
      >
        <Sun className="size-4" />
      </button>
      <button
        type="button"
        aria-label="Dark theme"
        aria-pressed={dark}
        onClick={() => setTheme("dark")}
        className={itemClass(dark)}
      >
        <Moon className="size-4" />
      </button>
    </div>
  );
}
