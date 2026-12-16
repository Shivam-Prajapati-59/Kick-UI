"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  Copy,
  FileCode2,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { buildAiPrompt, getAiLinks } from "./ai-links";
import {
  playErrorCue,
  playOpenCue,
  unlockSound,
  useCopyChime,
} from "@/lib/sound";
import { cn } from "@/lib/utils";
import { componentIndex } from "@/generated/component-index";
import {
  KickButtonGroup,
  KickButtonGroupItem,
  KickButtonSeparator,
} from "@/components/custom/KickButton";

type CopyStatus = "idle" | "copied" | "error";

const LABELS = {
  idle: "Copy page",
  copied: "Copied",
  error: "Failed",
} as const satisfies Record<CopyStatus, string>;

export function PageAiActions({
  slug,
  title,
  previewPath,
}: {
  slug: string;
  title: string;
  previewPath?: string;
}) {
  const [status, setStatus] = useState<CopyStatus>("idle");
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const copyingRef = useRef<boolean>(false);
  const copyChime = useCopyChime();

  const template =
    componentIndex.find((item) => item.slug === slug)?.category === "templates";
  const markdownPath = `/${template ? "templates" : "components"}/${slug}.md`;
  const prompt = buildAiPrompt(slug, title);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const showStatus = useCallback(
    (next: CopyStatus) => {
      setStatus(next);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        setStatus("idle");
        copyChime.reset();
      }, 2000);
    },
    [copyChime],
  );

  const handleCopyPage = useCallback(async () => {
    if (copyingRef.current) return;
    copyingRef.current = true;
    void unlockSound();
    const markdown = fetch(markdownPath).then(async (response) => {
      if (!response.ok) throw new Error("Markdown not available");
      return new Blob([await response.text()], { type: "text/plain" });
    });
    try {
      // Safari drops the click's clipboard permission after an await, so the
      // pending fetch goes straight into the clipboard write.
      if (typeof ClipboardItem !== "undefined") {
        await navigator.clipboard.write([
          new ClipboardItem({ "text/plain": markdown }),
        ]);
      } else {
        await navigator.clipboard.writeText(await (await markdown).text());
      }
      showStatus("copied");
      copyChime.chime();
    } catch {
      playErrorCue();
      showStatus("error");
    } finally {
      copyingRef.current = false;
    }
  }, [copyChime, markdownPath, showStatus]);

  const handleCopyPrompt = useCallback(async () => {
    if (copyingRef.current) return;
    copyingRef.current = true;
    void unlockSound();
    try {
      await navigator.clipboard.writeText(prompt);
      showStatus("copied");
      copyChime.chime();
    } catch {
      playErrorCue();
      showStatus("error");
    } finally {
      copyingRef.current = false;
    }
  }, [copyChime, prompt, showStatus]);

  const label = LABELS[status];

  const externalItems = getAiLinks(slug, title, previewPath);

  return (
    <KickButtonGroup bezel>
      <KickButtonGroupItem type="button" onClick={handleCopyPage}>
        <span className="relative block size-4">
          <Copy
            aria-hidden="true"
            className={cn(
              "absolute inset-0 size-4 transition-[opacity,transform,filter] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-opacity",
              status === "copied"
                ? "scale-50 opacity-0 blur-[2px] motion-reduce:scale-100 motion-reduce:blur-none"
                : "blur-0 scale-100 opacity-100",
            )}
          />
          <Check
            aria-hidden="true"
            className={cn(
              "absolute inset-0 size-4 transition-[opacity,transform,filter] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-opacity",
              status === "copied"
                ? "blur-0 scale-100 opacity-100"
                : "scale-50 opacity-0 blur-[2px] motion-reduce:scale-100 motion-reduce:blur-none",
            )}
          />
        </span>
        <span className="grid">
          {Object.values(LABELS).map((text) => (
            <span
              key={text}
              aria-hidden={text !== label}
              className={cn(
                "col-start-1 row-start-1",
                text !== label && "invisible",
              )}
            >
              {text}
            </span>
          ))}
        </span>
      </KickButtonGroupItem>
      <KickButtonSeparator />
      <DropdownMenu
        onOpenChange={(open) => {
          if (!open) return;
          void unlockSound();
          playOpenCue();
        }}
      >
        <DropdownMenuTrigger asChild>
          <KickButtonGroupItem
            type="button"
            aria-label="More AI actions"
            className="px-2 [&[data-state=open]_svg]:rotate-180"
          >
            <ChevronDown
              aria-hidden="true"
              className="size-3.5 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none"
            />
          </KickButtonGroupItem>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          collisionPadding={12}
          align="end"
          className="motion-reduce:data-[state=open]:zoom-in-100 motion-reduce:data-[state=closed]:zoom-out-100 motion-reduce:data-[side=bottom]:slide-in-from-top-0 motion-reduce:data-[side=left]:slide-in-from-right-0 motion-reduce:data-[side=right]:slide-in-from-left-0 motion-reduce:data-[side=top]:slide-in-from-bottom-0 w-64 rounded-(--kick-radius) duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] data-[state=closed]:duration-150"
        >
          <DropdownMenuItem
            className="cursor-pointer items-start rounded-[calc(var(--kick-radius)-5px)] py-2"
            onSelect={() => void handleCopyPrompt()}
          >
            <Copy aria-hidden="true" className="mt-0.5" />
            <span className="flex flex-col">
              <span className="text-sm">Copy prompt</span>
              <span className="text-muted-foreground text-xs">
                Paste into Cursor or Claude Code
              </span>
            </span>
          </DropdownMenuItem>
          <DropdownMenuItem
            asChild
            className="cursor-pointer items-start rounded-[calc(var(--kick-radius)-5px)] py-2"
          >
            <a href={markdownPath} target="_blank" rel="noopener noreferrer">
              <FileCode2 aria-hidden="true" className="mt-0.5" />
              <span className="flex flex-col">
                <span className="text-sm">View as Markdown</span>
                <span className="text-muted-foreground text-xs">
                  Raw docs for LLMs
                </span>
              </span>
            </a>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuLabel className="text-muted-foreground px-2 py-1.5 text-xs font-medium">
            Open in
          </DropdownMenuLabel>
          {externalItems.map(
            ({ label: itemLabel, href, icon: Icon, iconClassName, hint }) => (
              <DropdownMenuItem
                key={itemLabel}
                asChild
                className={cn(
                  "cursor-pointer rounded-[calc(var(--kick-radius)-5px)] py-2",
                  hint && "items-start",
                )}
              >
                <a href={href} target="_blank" rel="noopener noreferrer">
                  <Icon
                    aria-hidden="true"
                    className={cn(iconClassName, hint && "mt-0.5")}
                  />
                  {hint ? (
                    <span className="flex flex-col">
                      <span className="text-sm">{itemLabel}</span>
                      <span className="text-muted-foreground text-xs">
                        {hint}
                      </span>
                    </span>
                  ) : (
                    itemLabel
                  )}
                  <ArrowUpRight
                    aria-hidden="true"
                    className={cn(
                      "text-muted-foreground ml-auto size-3.5",
                      hint && "mt-0.5",
                    )}
                  />
                </a>
              </DropdownMenuItem>
            ),
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </KickButtonGroup>
  );
}
