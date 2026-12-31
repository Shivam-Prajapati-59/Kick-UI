"use client";

import { Terminal } from "lucide-react";
import { Fragment, useEffect, useRef, useState } from "react";
import { CopyIcon } from "@/components/custom/CopyIcon";
import { trackCopy } from "@/lib/analytics";
import { unlockSound, useCopyChime } from "@/lib/sound";

const INSTALL_TOKEN_CLASSES = [
  "text-[#be185d] dark:text-[#f5a3cf]",
  "text-[#1f2937] dark:text-[#e3eaf2]",
  "text-[#7c3aed] dark:text-[#c4a1ff]",
];

/** A command in the install colors, word by word. */
export function CommandText({ command }: { command: string }) {
  return command.split(" ").map((token, index) => (
    <Fragment key={index}>
      {index > 0 && " "}
      <span
        className={
          INSTALL_TOKEN_CLASSES[index] ??
          "text-[#5b21b6]/85 dark:text-[#d4c6ff]"
        }
      >
        {token}
      </span>
    </Fragment>
  ));
}

export function CopyInstallCommand({ command }: { command: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "error">("idle");
  const copied = status === "copied";
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const copyChime = useCopyChime();

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const handleCopy = async () => {
    void unlockSound();
    try {
      await navigator.clipboard.writeText(command);
      trackCopy("install");
      setStatus("copied");
      copyChime.chime();
    } catch {
      // Clipboard access may be unavailable.
      setStatus("error");
    }
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setStatus("idle");
      copyChime.reset();
    }, 1500);
  };

  return (
    <div className="kick-well text-muted-foreground flex h-9 min-w-0 items-center gap-2 rounded-(--kick-radius) pr-1 pl-3">
      <Terminal className="size-4 shrink-0" aria-hidden="true" />
      <code
        title={command}
        className="min-w-0 flex-1 truncate font-mono text-[13px] whitespace-nowrap"
      >
        <CommandText command={command} />
      </code>
      <button
        type="button"
        onClick={handleCopy}
        aria-label={
          copied
            ? "Copied install command"
            : status === "error"
              ? "Couldn't copy install command"
              : "Copy install command"
        }
        className="text-muted-foreground hover:text-foreground focus-visible:ring-ring flex size-7 shrink-0 items-center justify-center rounded-[calc(var(--kick-radius)-4px)] transition-[color,background-color,scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] outline-none focus-visible:ring-2 active:scale-[0.97] motion-reduce:active:scale-100"
      >
        <CopyIcon copied={copied} />
      </button>
      <span aria-live="polite" className="sr-only">
        {copied ? "Copied" : status === "error" ? "Couldn't copy" : ""}
      </span>
    </div>
  );
}
