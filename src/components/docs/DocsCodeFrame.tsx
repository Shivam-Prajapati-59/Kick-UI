"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronsUpDown } from "lucide-react";
import { toast } from "@/components/feedback/Toaster";
import { CopyIcon } from "@/components/custom/CopyIcon";
import { trackCopy } from "@/lib/analytics";
import { unlockSound, useCopyChime } from "@/lib/sound";
import { cn } from "@/lib/utils";

/** Copy and expand controls around code that was highlighted on the server. */
export function DocsCodeFrame({
  collapsible,
  children,
}: {
  collapsible: boolean;
  children: ReactNode;
}) {
  const preRef = useRef<HTMLPreElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [copied, setCopied] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const copyChime = useCopyChime();
  const collapsed = collapsible && !expanded;

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const handleCopy = async () => {
    void unlockSound();
    try {
      await navigator.clipboard.writeText(preRef.current?.textContent ?? "");
    } catch {
      return; // Clipboard access may be unavailable.
    }
    trackCopy("usage");
    setCopied(true);
    copyChime.chime();
    toast("Copied to clipboard");
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setCopied(false);
      copyChime.reset();
    }, 2000);
  };

  return (
    <div className="group border-border dark:bg-background relative overflow-hidden rounded-lg border bg-slate-50">
      <pre
        ref={preRef}
        tabIndex={0}
        aria-label="Code example"
        className={cn(
          "scrollbar-hide focus-visible:ring-ring overflow-x-auto rounded-lg p-4 font-mono text-sm leading-6 [--code-light-weight:600] focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset dark:[--code-light-weight:400]",
          collapsed && "max-h-[38rem] overflow-y-hidden",
        )}
      >
        {children}
      </pre>
      {collapsed && (
        <div className="dark:to-background pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-linear-to-b from-transparent to-slate-50" />
      )}
      {collapsible && (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((value) => !value)}
          className="border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground absolute right-3 bottom-3 flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors"
        >
          <ChevronsUpDown className="size-3.5" aria-hidden="true" />
          {expanded ? "Collapse" : "Expand"}
        </button>
      )}
      <button
        type="button"
        onClick={handleCopy}
        aria-label={copied ? "Copied!" : "Copy code"}
        className={cn(
          "border-border bg-background hover:bg-muted absolute top-3 right-3 flex size-7 items-center justify-center rounded-md border opacity-0 transition-[opacity,color,background-color] duration-200 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100",
          copied
            ? "text-emerald-500"
            : "text-muted-foreground hover:text-foreground",
        )}
      >
        <CopyIcon copied={copied} className="size-3.5" />
      </button>
    </div>
  );
}
