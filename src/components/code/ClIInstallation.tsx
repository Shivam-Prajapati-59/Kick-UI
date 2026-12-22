"use client";

import { useMemo, useState, useCallback, useRef } from "react";
import { ArrowUpRight, Check, ChevronDown, Copy } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTheme } from "next-themes";
import { PrismAsync as SyntaxHighlighter } from "react-syntax-highlighter";
import { useCodeOptions } from "@/hooks/useCodeOptions";
import { coldarkDarkLike, coldarkLightLike } from "@/lib/code-theme";
import { playOpenCue, unlockSound, useCopyChime } from "@/lib/sound";
import { toast } from "@/components/feedback/Toaster";
import { generateInstallCommands, getCurrentCommand } from "@/lib/cli-commands";
import type { InstallMode } from "@/hooks/useCodeOptions";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@/components/ui/tooltip";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { KickButton } from "@/components/custom/KickButton";
import { PkgManagerTabs } from "./CommandTabs";
import { getAiLinks } from "@/components/docs/ai-links";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const tabTriggerClass =
  "text-muted-foreground hover:text-foreground data-[state=active]:text-foreground h-6 rounded-[calc(var(--kick-radius)-4px)] px-3 py-0 text-xs transition-[color,background-color,box-shadow] duration-150 ease-out data-[state=active]:kick-key!";

/* ------------------------------------------------------------------ */
/*  Props                                                              */
/* ------------------------------------------------------------------ */

interface CliInstallationProps {
  /** Component slug from the registry (e.g. "pill-button") */
  slug: string;
  title: string;
  dependencies: string[];
  /** Route the template installs, shown as a hint on the v0 link */
  previewPath?: string;
  /** Additional CSS classes */
  className?: string;
}

/* ------------------------------------------------------------------ */
/*  Sub-components                                                     */
/* ------------------------------------------------------------------ */

export default function CliInstallation({
  slug,
  title,
  dependencies,
  previewPath,
  className,
}: CliInstallationProps) {
  const { resolvedTheme } = useTheme();
  const {
    installMode: savedMode,
    setInstallMode: setMode,
    packageManager,
    setPackageManager,
  } = useCodeOptions();
  const syntaxTheme =
    resolvedTheme === "light" ? coldarkLightLike : coldarkDarkLike;

  const commands = useMemo(() => {
    return generateInstallCommands({ name: slug, dependencies });
  }, [dependencies, slug]);

  const hasManual = !!commands.manual;
  // A saved "manual" has nothing to show on pages without dependencies; keep the saved preference.
  const mode = hasManual ? savedMode : "cli";

  /* ---- copy state ---- */
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const copyChime = useCopyChime();

  /* ---- current command ---- */
  const currentCommand = useMemo(() => {
    return getCurrentCommand(commands, mode, packageManager);
  }, [commands, mode, packageManager]);

  const handleCopy = useCallback(async () => {
    if (!currentCommand) return;
    void unlockSound();
    try {
      await navigator.clipboard.writeText(currentCommand);
      setCopied(true);
      copyChime.chime();
      toast("Copied to clipboard");
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        setCopied(false);
        copyChime.reset();
      }, 2000);
    } catch {
      // clipboard unavailable
    }
  }, [currentCommand, copyChime]);

  return (
    <div className={cn("my-6", className)}>
      <h3 className="mb-3 text-base font-semibold tracking-tight">Install</h3>

      {/* Mode tabs (shadcn Tabs) */}
      <div className="mb-2 flex items-center justify-between gap-2">
        {/* Left: shadcn Tabs for CLI / Manual */}
        <Tabs value={mode} onValueChange={(v) => setMode(v as InstallMode)}>
          <TabsList className="kick-well rounded-(--kick-radius) bg-transparent p-[3px] group-data-[orientation=horizontal]/tabs:h-8">
            <TabsTrigger value="cli" className={tabTriggerClass}>
              CLI
            </TabsTrigger>
            {hasManual ? (
              <TabsTrigger value="manual" className={tabTriggerClass}>
                Manual
              </TabsTrigger>
            ) : (
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="inline-block">
                    <TabsTrigger
                      value="manual"
                      disabled
                      className={tabTriggerClass}
                    >
                      Manual
                    </TabsTrigger>
                  </span>
                </TooltipTrigger>
                <TooltipContent>
                  No dependencies — head to the &ldquo;Code&rdquo; section
                </TooltipContent>
              </Tooltip>
            )}
          </TabsList>
        </Tabs>

        <DropdownMenu
          onOpenChange={(open) => {
            if (!open) return;
            void unlockSound();
            playOpenCue();
          }}
        >
          <DropdownMenuTrigger asChild>
            <KickButton
              variant="soft"
              size="sm"
              bezel
              className="gap-1.5 rounded-(--kick-radius) [&[data-state=open]_svg]:rotate-180"
            >
              Open in
              <ChevronDown
                aria-hidden="true"
                className="size-3.5 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none"
              />
            </KickButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            collisionPadding={12}
            align="end"
            className="motion-reduce:data-[state=open]:zoom-in-100 motion-reduce:data-[state=closed]:zoom-out-100 motion-reduce:data-[side=bottom]:slide-in-from-top-0 motion-reduce:data-[side=left]:slide-in-from-right-0 motion-reduce:data-[side=right]:slide-in-from-left-0 motion-reduce:data-[side=top]:slide-in-from-bottom-0 w-56 rounded-(--kick-radius) duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] data-[state=closed]:duration-150"
          >
            {getAiLinks(slug, title, previewPath).map(
              ({ label, href, icon: Icon, iconClassName, hint }) => (
                <DropdownMenuItem
                  key={label}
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
                        <span className="text-sm">{label}</span>
                        <span className="text-muted-foreground text-xs">
                          {hint}
                        </span>
                      </span>
                    ) : (
                      label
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
      </div>

      {/* Command display */}
      <div className="border-border bg-card overflow-hidden rounded-lg border">
        {/* Package manager tabs */}
        <div className="border-border/50 bg-muted/20 flex items-center border-b px-3 py-2">
          <PkgManagerTabs
            value={packageManager}
            onValueChange={setPackageManager}
            showIcons
          />
        </div>

        {/* Command + copy */}
        <div className="group relative">
          <SyntaxHighlighter
            language="bash"
            style={syntaxTheme}
            showLineNumbers={false}
            wrapLongLines
            className="code-highlighter"
            customStyle={{
              margin: 0,
              borderRadius: 0,
              fontSize: "0.875rem",
              lineHeight: "1.5rem",
            }}
          >
            {currentCommand || "No command available"}
          </SyntaxHighlighter>

          <button
            onClick={handleCopy}
            className={cn(
              "absolute top-1/2 right-3 z-10 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md",
              "border-border border transition-all duration-200",
              copied
                ? "bg-emerald-600/20 text-emerald-400"
                : "bg-background text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
            aria-label={copied ? "Copied!" : "Copy install command"}
          >
            {copied ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
