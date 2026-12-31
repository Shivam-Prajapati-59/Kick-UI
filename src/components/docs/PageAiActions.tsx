"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type ComponentType,
} from "react";
import {
  ChevronDown,
  CodeXml,
  FileCode2,
  Sparkles,
  Terminal,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AiLinkItems,
  MarkdownIcon,
  buildGuidePrompt,
  getAiLinks,
  getPromptLinks,
} from "./ai-links";
import { buildFullPrompt } from "@/lib/ai-prompt";
import { trackCopy } from "@/lib/analytics";
import { copyText, fetchText } from "@/lib/copy-text";
import { SITE_CONFIG } from "@/lib/site-config";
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
import {
  COPY_SWAP,
  COPY_SWAPPED_OUT,
  CopyIcon,
} from "@/components/custom/CopyIcon";

type Action = "page" | "markdown" | "prompt" | "usage" | "source" | "install";
type Status = "idle" | "copied" | "error";

const LABELS = {
  idle: "Copy page",
  copied: "Copied",
  error: "Failed",
} as const satisfies Record<Status, string>;

interface MenuRow {
  action: Exclude<Action, "page">;
  label: string;
  icon: ComponentType<{ className?: string }>;
  text: () => string | Promise<string>;
}

/** Every file of a registry item, one after another. */
async function fetchSource(slug: string): Promise<string> {
  const response = await fetch(`/r/${slug}.json`);
  if (!response.ok) throw new Error("Source not available");
  const { files } = (await response.json()) as {
    files: { path: string; content: string }[];
  };
  return files
    .map((file) =>
      files.length > 1
        ? `// ${file.path.split("/").pop()}\n${file.content}`
        : file.content,
    )
    .join("\n\n");
}

/** The Copy page split button and its menu, for any page. */
export function AiActions({
  pageText,
  rows,
  links,
}: {
  pageText: () => Promise<string>;
  rows: MenuRow[];
  links: ComponentProps<typeof AiLinkItems>["links"];
}) {
  const [state, setState] = useState<{ action: Action; status: Status }>({
    action: "page",
    status: "idle",
  });
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const copyingRef = useRef<boolean>(false);
  const copyChime = useCopyChime();

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const showStatus = useCallback(
    (action: Action, next: Status) => {
      setState({ action, status: next });
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        copyChime.reset();
      }
      timerRef.current = setTimeout(() => {
        setState((prev) => ({ ...prev, status: "idle" }));
        copyChime.reset();
      }, 2000);
    },
    [copyChime],
  );

  const copy = useCallback(
    async (action: Action, text: string | Promise<string>) => {
      if (copyingRef.current) {
        if (typeof text !== "string") text.catch(() => {});
        return;
      }
      copyingRef.current = true;
      void unlockSound();
      try {
        await copyText(text);
        trackCopy(action === "source" ? "code" : action);
        showStatus(action, "copied");
        copyChime.chime();
      } catch {
        playErrorCue();
        showStatus(action, "error");
      } finally {
        copyingRef.current = false;
      }
    },
    [copyChime, showStatus],
  );

  const pageStatus = state.action === "page" ? state.status : "idle";
  const menuNotice =
    state.action === "page" || state.status === "idle"
      ? ""
      : state.status === "copied"
        ? "Copied"
        : "Couldn't copy";

  return (
    <KickButtonGroup bezel>
      <KickButtonGroupItem
        type="button"
        onClick={() => void copy("page", pageText())}
      >
        <CopyIcon copied={pageStatus === "copied"} />
        <span aria-hidden="true" className="grid *:[grid-area:1/1]">
          {(Object.keys(LABELS) as Status[]).map((key) => (
            <span
              key={key}
              className={cn(COPY_SWAP, key !== pageStatus && COPY_SWAPPED_OUT)}
            >
              {LABELS[key]}
            </span>
          ))}
        </span>
        <span aria-live="polite" className="sr-only">
          {LABELS[pageStatus]}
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
          <span aria-live="polite" className="sr-only">
            {menuNotice}
          </span>
          {rows.map(({ action, label, icon, text }) => {
            const own = state.action === action;
            return (
              <DropdownMenuItem
                key={action}
                className="cursor-pointer gap-2.5 rounded-[calc(var(--kick-radius)-5px)] py-2 pointer-coarse:py-3"
                onSelect={(event) => {
                  event.preventDefault();
                  void copy(action, text());
                }}
              >
                <CopyIcon
                  copied={own && state.status === "copied"}
                  icon={icon}
                  className={cn(
                    "size-4",
                    own && state.status === "copied" && "text-foreground",
                  )}
                />
                <span className="text-sm">
                  {own && state.status === "error" ? "Couldn't copy" : label}
                </span>
              </DropdownMenuItem>
            );
          })}
          <DropdownMenuSeparator />
          <DropdownMenuLabel className="text-muted-foreground px-2 py-1.5 text-xs font-medium">
            Open in
          </DropdownMenuLabel>
          <AiLinkItems links={links} />
        </DropdownMenuContent>
      </DropdownMenu>
    </KickButtonGroup>
  );
}

export function PageAiActions({
  slug,
  title,
  previewPath,
  usage,
  guide = false,
}: {
  slug: string;
  title: string;
  previewPath?: string;
  usage?: string;
  /** A `/docs/<slug>` guide instead of a component or template. */
  guide?: boolean;
}) {
  const template =
    componentIndex.find((item) => item.slug === slug)?.category === "templates";
  const section = guide ? "docs" : template ? "templates" : "components";
  const markdownPath = `/${section}/${slug}.md`;
  const links = guide
    ? getPromptLinks(buildGuidePrompt(slug, title))
    : getAiLinks(slug, title, previewPath);

  const rows: MenuRow[] = [
    {
      action: "markdown",
      label: "Copy Markdown",
      icon: MarkdownIcon,
      text: () => fetchText(markdownPath),
    },
    {
      action: "prompt",
      label: "Copy prompt",
      icon: Sparkles,
      text: () =>
        fetchText(markdownPath).then((markdown) =>
          buildFullPrompt({
            kind: guide ? "guide" : template ? "template" : "component",
            title,
            url: `${SITE_CONFIG.url}${markdownPath}`,
            markdown,
          }),
        ),
    },
    ...(usage?.trim()
      ? [
          {
            action: "usage" as const,
            label: "Copy usage example",
            icon: FileCode2,
            text: () => usage.trim(),
          },
        ]
      : []),
    ...(guide || template
      ? []
      : [
          {
            action: "source" as const,
            label: "Copy component source",
            icon: CodeXml,
            text: () => fetchSource(slug),
          },
        ]),
    ...(guide
      ? []
      : [
          {
            action: "install" as const,
            label: "Copy install command",
            icon: Terminal,
            text: () => `npx shadcn@latest add @kick-ui/${slug}`,
          },
        ]),
  ];

  return (
    <AiActions
      pageText={() => fetchText(markdownPath)}
      rows={rows}
      links={links}
    />
  );
}
