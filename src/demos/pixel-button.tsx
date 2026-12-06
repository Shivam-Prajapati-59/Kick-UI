"use client";

import { useEffect, useRef, useState } from "react";
import { MousePointer2 } from "lucide-react";
import { motion, useAnimate, useReducedMotion } from "motion/react";
import { PixelButton } from "@registry/new-york/components/pixel-button/pixel-button";
import { DemoHint } from "@/components/docs/DemoHint";

const sleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

export default function PixelButtonDemo() {
  const wrapper = useRef<HTMLDivElement>(null);
  const [cursor, animate] = useAnimate<HTMLSpanElement>();
  const [touched, setTouched] = useState(false);
  // Read in cleanup, where state would be stale.
  const touchedRef = useRef(false);
  const takeOver = () => {
    touchedRef.current = true;
    setTouched(true);
  };
  const [hovered, setHovered] = useState(false);
  const [visible, setVisible] = useState(false);
  const reduced = useReducedMotion();

  // Only run the ghost while the demo is on screen and the tab is in front.
  useEffect(() => {
    const node = wrapper.current;
    if (!node) return;
    let inView = false;
    const sync = () => setVisible(inView && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      sync();
    });
    observer.observe(node);
    document.addEventListener("visibilitychange", sync);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  // A ghost cursor taps the button now and then until the visitor clicks it;
  // it steps aside while their own pointer is over the button.
  useEffect(() => {
    if (reduced || touched || hovered || !visible) return;
    let cancelled = false;
    let ghostPressing = false;
    let squeeze: { stop: () => void } | undefined;
    const ghost = cursor.current;

    const press = (type: "pointerdown" | "pointerup") => {
      const button = wrapper.current?.querySelector("button");
      const tip = cursor.current?.getBoundingClientRect();
      if (!button || !tip) return;
      button.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          clientX: tip.left + 4,
          clientY: tip.top + 4,
          pointerType: "mouse",
          button: 0,
          isPrimary: true,
        }),
      );
    };

    (async () => {
      await sleep(700);
      while (!cancelled) {
        await animate(
          cursor.current,
          { opacity: 1, x: 0, y: 0 },
          { duration: 0.5, ease: [0.23, 1, 0.32, 1] },
        );
        if (cancelled) break;
        await sleep(150);
        if (cancelled) break;
        press("pointerdown");
        ghostPressing = true;
        squeeze = animate(cursor.current, { scale: 0.82 }, { duration: 0.1 });
        await squeeze;
        if (cancelled) break;
        press("pointerup");
        ghostPressing = false;
        await animate(
          cursor.current,
          { scale: 1 },
          { type: "spring", bounce: 0, duration: 0.3 },
        );
        await sleep(1100);
        if (cancelled) break;
        await animate(
          cursor.current,
          { opacity: 0, x: 14, y: 14 },
          { duration: 0.3, ease: [0.23, 1, 0.32, 1] },
        );
        await sleep(1400);
      }
    })().catch(() => {});

    return () => {
      cancelled = true;
      squeeze?.stop();
      // Release only the ghost's own press; a visitor's press stays theirs.
      if (ghostPressing && !touchedRef.current) press("pointerup");
      if (ghost)
        animate(ghost, { opacity: 0, x: 14, y: 14, scale: 1 }, { duration: 0 });
    };
  }, [animate, cursor, reduced, touched, hovered, visible]);

  return (
    <div
      ref={wrapper}
      className="flex w-full max-w-[360px] flex-col items-center gap-4"
      onPointerEnter={(event) => {
        if (event.nativeEvent.isTrusted) setHovered(true);
      }}
      onPointerLeave={() => setHovered(false)}
      onPointerDown={(event) => {
        if (event.nativeEvent.isTrusted) takeOver();
      }}
    >
      <div className="relative w-full">
        {/* Keyboard presses count too; the ghost only sends pointer events. */}
        <PixelButton
          onClick={takeOver}
          className="w-full text-white [--pixel-button-color:#4f5bff]"
        >
          Swap
        </PixelButton>
        {!reduced && (
          <motion.span
            ref={cursor}
            aria-hidden="true"
            initial={{ opacity: 0, x: 14, y: 14 }}
            animate={touched ? { opacity: 0 } : undefined}
            className="pointer-events-none absolute top-[58%] left-[68%] z-20 drop-shadow-[0_2px_4px_rgb(0_0_0/0.3)]"
          >
            <MousePointer2
              className="size-[22px] fill-white text-neutral-900"
              strokeWidth={1.5}
            />
          </motion.span>
        )}
      </div>
      <DemoHint action="click" />
    </div>
  );
}
