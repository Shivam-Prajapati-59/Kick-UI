"use client";

import {
  startTransition,
  useState,
  useEffect,
  useCallback,
  useRef,
  useSyncExternalStore,
} from "react";
import { usePathname } from "next/navigation";
import { ChevronsUpDown } from "lucide-react";
import { trackCopy } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import { CopyIcon } from "@/components/custom/CopyIcon";
import { useTheme } from "next-themes";
import { PrismAsync as SyntaxHighlighter } from "react-syntax-highlighter";
import { coldarkDarkLike, coldarkLightLike } from "@/lib/code-theme";
import { unlockSound, useCopyChime } from "@/lib/sound";
import { toast } from "@/components/feedback/Toaster";

/* ------------------------------------------------------------------ */
/*  Per-route expansion state — survives re-renders within a session   */
/* ------------------------------------------------------------------ */

const routeExpansionState: Record<string, Record<string, boolean>> = {};

const noopSubscribe = () => () => {};

function hashSnippet(str: string | undefined): string {
  if (!str) return "empty";
  let hash = 0;
  const len = Math.min(str.length, 500);
  for (let i = 0; i < len; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return hash.toString(36);
}

/* ------------------------------------------------------------------ */
/*  Props                                                              */
/* ------------------------------------------------------------------ */

interface CodeHighlighterProps {
  /** The code string to display */
  codeString: string;
  /** Syntax highlighting language (e.g. "tsx", "css", "bash") */
  language?: string;
  /** Show line numbers (default: true) */
  showLineNumbers?: boolean;
  /** Max visible lines before showing expand button (default: 25) */
  maxLines?: number;
  /** Stable ID for persisting expand state across re-renders */
  snippetId?: string;
  /** Additional CSS classes on the outer wrapper */
  className?: string;
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export default function CodeHighlighter({
  codeString,
  language = "tsx",
  showLineNumbers = true,
  maxLines = 25,
  snippetId,
  className,
}: CodeHighlighterProps) {
  const pathname = usePathname();
  const { resolvedTheme } = useTheme();
  const key = snippetId || hashSnippet(codeString + "|" + language);
  // The theme is unknown on the server; render dark until hydrated.
  const mounted = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  const isDarkTheme = !mounted || resolvedTheme !== "light";
  const syntaxTheme = isDarkTheme ? coldarkDarkLike : coldarkLightLike;

  /* ---- copy state ---- */
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const copyChime = useCopyChime();

  /* ---- expand/collapse state (persisted per route) ---- */
  const [expanded, setExpanded] = useState(
    () => routeExpansionState[pathname]?.[key] ?? false,
  );

  useEffect(() => {
    if (!routeExpansionState[pathname]) routeExpansionState[pathname] = {};
    routeExpansionState[pathname][key] = expanded;
  }, [expanded, pathname, key]);

  /* ---- derived ---- */
  const lines = codeString?.split("\n") ?? [];
  const shouldCollapse = lines.length > maxLines;
  // Highlighting a long file blocks the page, so collapsed code only renders
  // what shows (the extra line peeks out under the fade).
  const visibleCode =
    shouldCollapse && !expanded
      ? lines.slice(0, maxLines + 1).join("\n")
      : codeString;

  /* ---- handlers ---- */
  const handleCopy = useCallback(async () => {
    if (!codeString) return;
    void unlockSound();
    try {
      await navigator.clipboard.writeText(codeString);
      trackCopy("code");
      setCopied(true);
      copyChime.chime();
      toast("Copied to clipboard");
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => {
        setCopied(false);
        copyChime.reset();
      }, 2000);
    } catch {
      // clipboard API unavailable — no-op
    }
  }, [codeString, copyChime]);

  /* ---- render ---- */
  if (!codeString) {
    return (
      <div className="text-muted-foreground my-2 flex items-center gap-2 text-sm">
        <span>No code available for this combination.</span>
      </div>
    );
  }

  return (
    <div className={cn("group relative my-3", className)}>
      {/* Code container */}
      <div
        className="border-border scrollbar-hide dark:bg-background relative overflow-hidden rounded-lg border bg-slate-50"
        style={{
          maxHeight:
            shouldCollapse && !expanded
              ? `calc(1.5rem * ${maxLines} + 2rem)`
              : "none",
        }}
      >
        <SyntaxHighlighter
          language={language}
          style={syntaxTheme}
          showLineNumbers={showLineNumbers}
          // Sized for the whole file, so expanding doesn't move the code.
          lineNumberStyle={{ minWidth: `${String(lines.length).length}.25em` }}
          className="code-highlighter scrollbar-hide"
          customStyle={{
            margin: 0,
            borderRadius: "0.5rem",
            fontSize: "0.875rem",
            lineHeight: "1.5rem",
          }}
        >
          {visibleCode}
        </SyntaxHighlighter>

        {/* Gradient fade when collapsed */}
        {shouldCollapse && !expanded && (
          <div className="dark:to-background pointer-events-none absolute inset-x-0 bottom-0 h-[60%] bg-linear-to-b from-transparent to-slate-50" />
        )}

        {/* Expand/Collapse button */}
        {shouldCollapse && (
          <button
            onClick={() => startTransition(() => setExpanded((prev) => !prev))}
            className={cn(
              "absolute right-3 bottom-3 z-10 flex items-center gap-1.5 rounded-md",
              "border-border bg-background text-muted-foreground border px-3 py-1.5 text-xs font-medium",
              "hover:bg-muted hover:text-foreground transition-colors",
            )}
          >
            <ChevronsUpDown className="h-3.5 w-3.5" />
            {expanded ? "Collapse" : "Expand"}
          </button>
        )}
      </div>

      {/* Copy button */}
      <button
        onClick={handleCopy}
        className={cn(
          "absolute top-3 right-3 z-10 flex h-7 w-7 items-center justify-center rounded-md",
          "border-border text-muted-foreground border",
          "opacity-0 transition-all duration-200 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100",
          copied
            ? "bg-emerald-600/20 text-emerald-400 opacity-100"
            : "bg-background hover:bg-muted hover:text-foreground",
        )}
        aria-label={copied ? "Copied!" : "Copy code"}
      >
        <CopyIcon copied={copied} className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
