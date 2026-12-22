"use client";

import {
  useCallback,
  useEffect,
  useId,
  useSyncExternalStore,
  type CSSProperties,
} from "react";
import { useTheme } from "next-themes";
import { KickButton } from "@/components/custom/KickButton";
import { cn } from "@/lib/utils";
import { flushSync } from "react-dom";

export interface ThemeToggleButtonProps {
  showLabel?: boolean;
  className?: string;
}

const noopSubscribe = () => () => {};

export const ThemeToggleButton = ({
  showLabel = false,
  className,
}: ThemeToggleButtonProps) => {
  const mounted = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  const { setTheme, resolvedTheme } = useTheme();

  const toggleTheme = useCallback(() => {
    setTheme(resolvedTheme === "dark" ? "light" : "dark");
  }, [resolvedTheme, setTheme]);

  // Dark-mode keyboard shortcut: plain `d`, or Cmd/Ctrl+Shift+D.
  // The typing-target guard lives inline in the same condition so the
  // shortcut provably never hijacks text entry.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (
        !!target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      const mod = event.metaKey || event.ctrlKey;
      if (
        (!mod && !event.shiftKey && event.key.toLowerCase() === "d") ||
        (mod && event.shiftKey && event.key.toLowerCase() === "d")
      ) {
        event.preventDefault();
        toggleTheme();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [toggleTheme]);

  const handleClick = async (event: React.MouseEvent<HTMLButtonElement>) => {
    if (
      !document.startViewTransition ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      toggleTheme();
      return;
    }
    const x = event.clientX;
    const y = event.clientY;
    const endRadius = Math.hypot(
      Math.max(x, innerWidth - x),
      Math.max(y, innerHeight - y),
    );

    const transition = document.startViewTransition(async () => {
      flushSync(() => {
        toggleTheme();
      });
    });

    // Busy pages (live charts and feeds) can make the browser abort the
    // transition; the theme has already switched, so just skip the reveal.
    transition.updateCallbackDone.catch(() => {});
    transition.finished.catch(() => {});
    try {
      await transition.ready;
    } catch {
      return;
    }

    const clipPath = [
      `circle(0px at ${x}px ${y}px)`,
      `circle(${endRadius}px at ${x}px ${y}px)`,
    ];

    document.documentElement.animate(
      {
        clipPath: clipPath,
      },
      {
        duration: 500,
        easing: "ease-in-out",
        pseudoElement: "::view-transition-new(root)",
      },
    );
  };

  // `icon-sm` (size-8) matches the navbar's other h-8 controls. The
  // pre-hydration placeholder uses the same size and reserves the label, so
  // nothing resizes once the theme is known.
  if (!mounted) {
    return (
      <KickButton
        variant="soft"
        size={showLabel ? "default" : "icon-sm"}
        bezel
        className={cn(showLabel && "gap-2 px-4", className)}
        disabled
      >
        <span className="size-[1.15rem]" />
        {showLabel && (
          <span aria-hidden="true" className="invisible text-sm font-medium">
            Light
          </span>
        )}
      </KickButton>
    );
  }

  const dark = resolvedTheme === "dark";
  return (
    <KickButton
      variant="soft"
      size={showLabel ? "default" : "icon-sm"}
      bezel
      onClick={handleClick}
      className={cn(showLabel && "gap-2 px-4", className)}
      aria-label="Toggle theme"
      title="Toggle theme (D)"
    >
      <SunMoon dark={dark} />
      {showLabel && (
        <span className="text-sm font-medium">{dark ? "Dark" : "Light"}</span>
      )}
    </KickButton>
  );
};

/** Four-point sparkle centred on (x, y). */
const sparkle = (x: number, y: number, s: number) =>
  `M${x} ${y - s}Q${x} ${y} ${x + s} ${y}Q${x} ${y} ${x} ${y + s}Q${x} ${y} ${x - s} ${y}Q${x} ${y} ${x} ${y - s}Z`;

/**
 * The sun's disc grows into a slim crescent as a shadow slides across it;
 * the rays fold away and two sparkles twinkle in once the moon has formed.
 */
function SunMoon({ dark }: { dark: boolean }) {
  const maskId = useId();
  const ease =
    "duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none";
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-[1.15rem]">
      <mask id={maskId}>
        <rect width="24" height="24" fill="#fff" />
        <circle
          cx="17.5"
          cy="6.5"
          r="7.5"
          fill="#000"
          className={`transition-transform ${ease}`}
          style={{ transform: dark ? "none" : "translate(10px, -10px)" }}
        />
      </mask>
      <circle
        cx="12"
        cy="12"
        fill="currentColor"
        mask={`url(#${maskId})`}
        className={`transition-[r] ${ease}`}
        style={{ r: dark ? 8.5 : 4.5 } as CSSProperties}
      />
      <g
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        className={`transition-[transform,opacity] ${ease}`}
        style={{
          transformOrigin: "12px 12px",
          transform: dark ? "rotate(-45deg) scale(0.5)" : "none",
          opacity: dark ? 0 : 1,
        }}
      >
        <path d="M12 1.5v2M12 20.5v2M1.5 12h2M20.5 12h2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M4.6 19.4 6 18M18 6l1.4-1.4" />
      </g>
      {[
        { x: 18.5, y: 4.5, s: 2.6, delay: 220 },
        { x: 21, y: 10, s: 1.5, delay: 320 },
      ].map(({ x, y, s, delay }) => (
        <path
          key={x}
          d={sparkle(x, y, s)}
          fill="currentColor"
          className={`transition-[transform,opacity] ${ease}`}
          style={{
            transformOrigin: `${x}px ${y}px`,
            transform: dark ? "none" : "scale(0)",
            opacity: dark ? 1 : 0,
            transitionDelay: dark ? `${delay}ms` : "0ms",
          }}
        />
      ))}
    </svg>
  );
}
