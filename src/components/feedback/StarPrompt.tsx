"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { COPIED_EVENT } from "@/lib/copied-event";

const STORAGE_KEY = "kick-ui-star-prompt";
const SHOW_DELAY_MS = 1500;

// Loaded only once the card is due, so it adds no first-load JS.
const StarPromptCard = dynamic(() => import("./StarPromptCard"), {
  ssr: false,
});

/** Shows the support card once, after the visitor's first copy. */
export function StarPrompt() {
  const [shown, setShown] = useState(false);
  const close = useCallback(() => setShown(false), []);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let scheduled = false;
    const onCopied = () => {
      if (scheduled) return;
      try {
        // Storage that throws (private mode) counts as seen, so it never nags.
        if (localStorage.getItem(STORAGE_KEY) !== null) return;
      } catch {
        return;
      }
      scheduled = true;
      timer = setTimeout(() => {
        try {
          localStorage.setItem(STORAGE_KEY, "1");
        } catch {
          // Storage is full or blocked; the card still opens this visit.
        }
        setShown(true);
      }, SHOW_DELAY_MS);
    };
    window.addEventListener(COPIED_EVENT, onCopied);
    return () => {
      window.removeEventListener(COPIED_EVENT, onCopied);
      clearTimeout(timer);
    };
  }, []);

  return shown ? <StarPromptCard onClose={close} /> : null;
}
