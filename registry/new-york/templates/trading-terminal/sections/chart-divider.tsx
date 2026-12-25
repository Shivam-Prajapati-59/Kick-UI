"use client";

import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";

type Bounds = { current: number; min: number; max: number };

let cursorOwners = 0;
let savedCursor = "";
let savedUserSelect = "";

function claimCursor() {
  if (cursorOwners === 0) {
    savedCursor = document.documentElement.style.cursor;
    savedUserSelect = document.body.style.webkitUserSelect;
  }
  cursorOwners += 1;
  document.documentElement.style.cursor = "row-resize";
  // The prefixed name works everywhere; older Safari ignores the plain one.
  document.body.style.webkitUserSelect = "none";
}

function releaseCursor() {
  if (cursorOwners <= 0) return;
  cursorOwners -= 1;
  if (cursorOwners === 0) {
    document.documentElement.style.cursor = savedCursor;
    document.body.style.webkitUserSelect = savedUserSelect;
  }
}

export function ChartDivider({
  height,
  onChange,
  onReset,
  getBounds,
}: {
  height: number | null;
  onChange: (px: number) => void;
  onReset: () => void;
  getBounds: () => Bounds | null;
}) {
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{
    pointerId: number;
    y: number;
    start: number;
  } | null>(null);
  const ownsCursor = useRef(false);

  const stopDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (drag.current?.pointerId !== event.pointerId) return;
    drag.current = null;
    if (ownsCursor.current) {
      ownsCursor.current = false;
      releaseCursor();
    }
    setDragging(false);
  };

  const startDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    if (drag.current) return;
    const bounds = getBounds();
    if (!bounds) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      pointerId: event.pointerId,
      y: event.clientY,
      start: bounds.current,
    };
    if (!ownsCursor.current) {
      ownsCursor.current = true;
      claimCursor();
    }
    setDragging(true);
  };

  const moveDrag = (event: PointerEvent<HTMLDivElement>) => {
    const state = drag.current;
    if (state?.pointerId !== event.pointerId) return;
    const bounds = getBounds();
    if (!bounds) {
      stopDrag(event);
      return;
    }
    // Dragging up (smaller clientY) grows the activity panel below.
    const next = state.start - (event.clientY - state.y);
    onChange(Math.round(Math.min(bounds.max, Math.max(bounds.min, next))));
  };

  const endDrag = (event: PointerEvent<HTMLDivElement>) => {
    stopDrag(event);
  };

  // Restore cursor/user-select if the component unmounts while dragging.
  useEffect(() => {
    return () => {
      if (ownsCursor.current) {
        ownsCursor.current = false;
        releaseCursor();
      }
    };
  }, []);

  const keyResize = (event: KeyboardEvent<HTMLDivElement>) => {
    const bounds = getBounds();
    if (!bounds) return;
    const step = event.shiftKey ? 48 : 16;
    const next: Record<string, number> = {
      ArrowUp: bounds.current + step,
      ArrowDown: bounds.current - step,
      Home: bounds.min,
      End: bounds.max,
    };
    if (!(event.key in next)) return;
    event.preventDefault();
    onChange(
      Math.round(Math.min(bounds.max, Math.max(bounds.min, next[event.key]))),
    );
  };

  const separatorRef = useRef<HTMLDivElement>(null);
  const [bounds, setBounds] = useState<Bounds | null>(null);

  useEffect(() => {
    const sync = () => setBounds(getBounds());
    sync();
    window.addEventListener("resize", sync);
    const parent = separatorRef.current?.parentElement;
    const observer =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(sync);
    if (parent && observer) observer.observe(parent);
    return () => {
      window.removeEventListener("resize", sync);
      observer?.disconnect();
    };
  }, [getBounds]);

  return (
    <div
      ref={separatorRef}
      role="separator"
      aria-orientation="horizontal"
      aria-label="Resize activity"
      aria-controls="activity"
      aria-valuemin={bounds?.min}
      aria-valuemax={bounds?.max}
      aria-valuenow={height ?? bounds?.current}
      tabIndex={0}
      onFocus={() => setBounds(getBounds())}
      onPointerDown={startDrag}
      onPointerMove={moveDrag}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onLostPointerCapture={endDrag}
      onKeyDown={keyResize}
      onDoubleClick={onReset}
      className="group relative order-[4] -my-1 hidden h-2 shrink-0 cursor-row-resize touch-none items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-(--terminal-accent) lg:flex"
    >
      <span
        className={`h-1 w-8 rounded-full transition-[background-color,scale] duration-150 ${
          dragging
            ? "scale-x-125 bg-(--terminal-accent)"
            : "bg-(--terminal-accent)/40 group-hover:bg-(--terminal-accent) group-focus-visible:bg-(--terminal-accent)"
        }`}
      />
    </div>
  );
}
