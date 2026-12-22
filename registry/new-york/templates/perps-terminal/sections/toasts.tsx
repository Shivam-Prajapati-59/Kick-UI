"use client";

import { useCallback, useEffect, useRef } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { X } from "lucide-react";

export interface Toast {
  id: string;
  tone: "long" | "short" | "neutral";
  title: string;
  body?: string;
}

const TONE: Record<Toast["tone"], string> = {
  long: "bg-(--terminal-long)",
  short: "bg-(--terminal-short)",
  neutral: "bg-(--terminal-accent)",
};

const LIFETIME_MS = 4_000;

export function Toasts({
  items,
  onDismiss,
}: {
  items: Toast[];
  onDismiss: (id: string) => void;
}) {
  const reduce = useReducedMotion();
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  // Ids of toasts holding keyboard focus; their expiry timer waits for focus.
  const pausedIds = useRef<Set<string>>(new Set());
  const fireAts = useRef(new Map<string, number>());
  // A ref because an exiting toast still holds the handlers of an older render.
  const liveIds = useRef(new Set<string>());

  const clearTimer = useCallback((id: string) => {
    const timer = timers.current.get(id);
    if (timer) clearTimeout(timer);
    timers.current.delete(id);
  }, []);

  const pauseToast = useCallback(
    (id: string) => {
      if (!liveIds.current.has(id)) return;
      if (pausedIds.current.has(id)) return;
      clearTimer(id);
      pausedIds.current = new Set([...pausedIds.current, id]);
      const fireAt = fireAts.current.get(id) ?? Date.now() + LIFETIME_MS;
      fireAts.current.set(id, Math.max(0, fireAt - Date.now()));
    },
    [clearTimer],
  );

  const resumeToast = useCallback(
    (id: string) => {
      // Hover and focus can both end; only the first one restarts the timer.
      if (!pausedIds.current.has(id)) return;
      pausedIds.current = new Set(
        [...pausedIds.current].filter((x) => x !== id),
      );
      const remaining = fireAts.current.get(id) ?? LIFETIME_MS;
      // A dismissed toast can still blur on its way out.
      if (!liveIds.current.has(id)) return;
      fireAts.current.set(id, Date.now() + remaining);
      timers.current.set(
        id,
        setTimeout(() => {
          timers.current.delete(id);
          fireAts.current.delete(id);
          onDismiss(id);
        }, remaining),
      );
    },
    [onDismiss],
  );

  // Each toast gets one timer when it appears; dismissed ones drop theirs.
  useEffect(() => {
    const live = timers.current;
    liveIds.current = new Set(items.map((item) => item.id));
    for (const item of items) {
      if (pausedIds.current.has(item.id) || live.has(item.id)) continue;
      live.set(
        item.id,
        setTimeout(() => {
          live.delete(item.id);
          fireAts.current.delete(item.id);
          onDismiss(item.id);
        }, LIFETIME_MS),
      );
      fireAts.current.set(item.id, Date.now() + LIFETIME_MS);
    }
    for (const [id, timer] of live) {
      if (items.some((item) => item.id === id)) continue;
      clearTimeout(timer);
      live.delete(id);
      pausedIds.current.delete(id);
      fireAts.current.delete(id);
    }
    for (const id of [...pausedIds.current]) {
      if (!items.some((item) => item.id === id)) pausedIds.current.delete(id);
      if (!items.some((item) => item.id === id)) fireAts.current.delete(id);
    }
  }, [items, onDismiss]);

  useEffect(() => {
    const live = timers.current;
    return () => {
      for (const timer of live.values()) clearTimeout(timer);
      live.clear();
    };
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed right-3 bottom-12 z-50 flex w-72 flex-col gap-2"
    >
      <AnimatePresence initial={false}>
        {items.map((item) => (
          <motion.div
            key={item.id}
            layout={!reduce}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: 8 }}
            transition={{ type: "spring", bounce: 0, duration: 0.25 }}
            onFocus={() => pauseToast(item.id)}
            onBlur={() => resumeToast(item.id)}
            onPointerEnter={() => pauseToast(item.id)}
            onPointerLeave={() => resumeToast(item.id)}
            className="border-border bg-popover text-popover-foreground pointer-events-auto relative flex gap-2.5 overflow-hidden rounded-lg border py-2 pr-8 pl-3 text-xs shadow-lg"
          >
            <span
              aria-hidden="true"
              className={`absolute inset-y-0 left-0 w-0.5 ${TONE[item.tone]}`}
            />
            <div className="min-w-0">
              <p className="font-medium">{item.title}</p>
              {item.body ? (
                <p className="text-muted-foreground mt-0.5">{item.body}</p>
              ) : null}
            </div>
            <button
              type="button"
              aria-label="Dismiss"
              onClick={() => onDismiss(item.id)}
              className="text-muted-foreground hover:text-foreground absolute top-1.5 right-1.5 grid size-5 place-items-center rounded transition-colors focus-visible:outline-2 focus-visible:outline-(--terminal-accent) focus-visible:outline-solid"
            >
              <X aria-hidden="true" className="size-3" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
