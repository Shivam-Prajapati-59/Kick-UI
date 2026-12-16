"use client";

import { Check, Copy, Terminal } from "lucide-react";
import { Fragment, useEffect, useRef, useState } from "react";
import { unlockSound, useCopyChime } from "@/lib/sound";
import { cn } from "@/lib/utils";

const INSTALL_TOKEN_CLASSES = [
  "text-[#be185d] dark:text-[#f5a3cf]",
  "text-[#1f2937] dark:text-[#e3eaf2]",
  "text-[#7c3aed] dark:text-[#c4a1ff]",
];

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
        {command.split(" ").map((token, index) => (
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
        ))}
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
        className="text-muted-foreground hover:text-foreground focus-visible:ring-ring flex size-7 shrink-0 items-center justify-center rounded-[calc(var(--kick-radius)-4px)] transition-[color,background-color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] outline-none focus-visible:ring-2 active:scale-[0.97] motion-reduce:active:scale-100"
      >
        <span className="relative block size-4">
          <Copy
            aria-hidden="true"
            className={cn(
              "absolute inset-0 size-4 transition-[opacity,transform,filter] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-opacity",
              copied
                ? "scale-50 opacity-0 blur-[2px] motion-reduce:scale-100 motion-reduce:blur-none"
                : "blur-0 scale-100 opacity-100",
            )}
          />
          <Check
            aria-hidden="true"
            className={cn(
              "absolute inset-0 size-4 transition-[opacity,transform,filter] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-opacity",
              copied
                ? "blur-0 scale-100 opacity-100"
                : "scale-50 opacity-0 blur-[2px] motion-reduce:scale-100 motion-reduce:blur-none",
            )}
          />
        </span>
      </button>
      <span aria-live="polite" className="sr-only">
        {copied ? "Copied" : status === "error" ? "Couldn't copy" : ""}
      </span>
    </div>
  );
}
