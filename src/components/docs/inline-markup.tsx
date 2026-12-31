import { Link } from "next-view-transitions";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const INLINE_PATTERN = /(`[^`]+`)|\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)]+)\)/g;

/**
 * Minimal inline markup for docs prose: `code` spans, **bold** and
 * [label](href) links (internal hrefs render as client-side Links). Code spans
 * win on overlap, so literal brackets inside backticks stay untouched.
 */
export function parseGuideInline(text: string): ReactNode[] {
  const parts: ReactNode[] = [];
  let lastIndex = 0;
  let key = 0;
  for (const match of text.matchAll(INLINE_PATTERN)) {
    const [full, code, bold, label, href] = match;
    const index = match.index ?? 0;
    if (index > lastIndex) parts.push(text.slice(lastIndex, index));
    if (code !== undefined) {
      parts.push(
        <code
          key={key}
          className={cn(
            "bg-muted text-foreground rounded-md box-decoration-clone px-1.5 py-0.5 font-mono text-[0.875em]",
            // Short names stay whole; long ones may still wrap on phones.
            code.length < 28 && "whitespace-nowrap",
          )}
        >
          {code.slice(1, -1)}
        </code>,
      );
    } else if (bold !== undefined) {
      parts.push(
        <strong key={key} className="text-foreground font-medium">
          {bold}
        </strong>,
      );
    } else if (label !== undefined && href !== undefined) {
      const internal = href.startsWith("/");
      parts.push(
        internal ? (
          <Link
            key={key}
            href={href}
            className="text-primary decoration-foreground/30 hover:decoration-foreground font-medium underline underline-offset-4 transition-colors"
          >
            {label}
          </Link>
        ) : (
          <a
            key={key}
            href={href}
            target="_blank"
            rel="noreferrer"
            className="text-primary decoration-foreground/30 hover:decoration-foreground font-medium underline underline-offset-4 transition-colors"
          >
            {label}
          </a>
        ),
      );
    }
    key += 1;
    lastIndex = index + full.length;
  }
  if (lastIndex < text.length) parts.push(text.slice(lastIndex));
  return parts;
}
