"use client";

import {
  useState,
  useCallback,
  useEffect,
  useRef,
  type CSSProperties,
  type ReactNode,
} from "react";
import dynamic from "next/dynamic";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import {
  Maximize2,
  Minimize2,
  Monitor,
  RotateCw,
  Smartphone,
  Tablet,
} from "lucide-react";
import { CopyInstallCommand } from "./CopyInstallCommand";
import { KickButton } from "@/components/custom/KickButton";
import { useTheme } from "next-themes";
import {
  getPreviewHeight,
  previewScales,
  type PreviewViewport,
} from "./preview-sizes";

const tabTriggerClass =
  "text-muted-foreground hover:text-foreground data-[state=active]:text-foreground h-7 rounded-[calc(var(--kick-radius)-4px)] px-3 py-0 text-sm font-medium transition-[color,background-color,box-shadow] duration-150 ease-out data-[state=active]:kick-key!";

const CodeExample = dynamic(() => import("@/components/code/CodeExample"), {
  loading: () => (
    <div
      className="border-border bg-muted/20 h-[420px] animate-pulse rounded-xl border motion-reduce:animate-none"
      aria-hidden="true"
    />
  ),
});

interface ComponentPreviewClientProps {
  slug: string;
  title?: string;
  installCommand?: string;
  dependencies?: string[];
  registryUrl?: string;
  previewPath?: string;
  fullPreview?: boolean;
  className?: string;
  /** Usage, props and written docs, shown below the demo on the Preview tab only. */
  children?: ReactNode;
}

const viewports = [
  { value: "desktop", label: "Desktop", width: null, icon: Monitor },
  { value: "tablet", label: "Tablet", width: 768, icon: Tablet },
  { value: "mobile", label: "Mobile", width: 390, icon: Smartphone },
] as const;

// Safari desktop still ships the prefixed element fullscreen API.
type FullscreenDocument = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
};

type FullscreenElement = HTMLDivElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};

export function ComponentPreviewClient({
  slug,
  title,
  installCommand,
  dependencies,
  registryUrl,
  previewPath,
  fullPreview = false,
  className,
  children,
}: ComponentPreviewClientProps) {
  const [activeTab, setActiveTab] = useState("preview");
  const [previewKey, setPreviewKey] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [viewport, setViewport] = useState<PreviewViewport>("desktop");
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fullscreenFailed, setFullscreenFailed] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const fullscreenButtonRef = useRef<HTMLButtonElement>(null);
  const exitButtonRef = useRef<HTMLButtonElement>(null);
  const fullscreenRequestRef = useRef(false);
  const { resolvedTheme } = useTheme();
  const selectedWidth = viewports.find(
    ({ value }) => value === viewport,
  )?.width;
  const previewHeight = getPreviewHeight(slug, viewport, fullPreview);
  const mobilePreviewHeight = getPreviewHeight(slug, "mobile", fullPreview);
  // Phones and fullscreen show the block at full size.
  const scale =
    viewport === "mobile" || isFullscreen ? undefined : previewScales[slug];
  const frameWidth = selectedWidth && selectedWidth * (scale?.narrow ?? 1);
  const frameKey = `${slug}-${previewKey}`;

  const handleReload = useCallback(() => {
    setIsSpinning(true);
    setFullscreenFailed(false);
    setPreviewKey((k) => k + 1);
  }, []);

  const openPreviewTab = useCallback(() => {
    window.open(`/preview/${slug}`, "_blank", "noopener");
  }, [slug]);

  const handleFullscreen = useCallback(() => {
    const container = containerRef.current as FullscreenElement | null;
    if (!container) return;
    const request = container.requestFullscreen
      ? container.requestFullscreen.bind(container)
      : container.webkitRequestFullscreen?.bind(container);
    if (!request) {
      openPreviewTab();
      return;
    }
    fullscreenRequestRef.current = true;
    try {
      Promise.resolve(request()).catch(() => {
        fullscreenRequestRef.current = false;
        setFullscreenFailed(true);
      });
    } catch {
      fullscreenRequestRef.current = false;
      setFullscreenFailed(true);
    }
  }, [openPreviewTab]);

  const handleExitFullscreen = useCallback(() => {
    const doc = document as FullscreenDocument;
    if (doc.fullscreenElement) void doc.exitFullscreen?.();
    else if (doc.webkitFullscreenElement) void doc.webkitExitFullscreen?.();
  }, []);

  const handleFullscreenChange = useCallback(() => {
    const doc = document as FullscreenDocument;
    const active =
      (doc.fullscreenElement ?? doc.webkitFullscreenElement) ===
      containerRef.current;
    if (active) {
      fullscreenRequestRef.current = false;
      setFullscreenFailed(false);
    }
    setIsFullscreen(active);
  }, []);

  useEffect(() => {
    const doc: EventTarget = document;
    doc.addEventListener("fullscreenchange", handleFullscreenChange);
    doc.addEventListener("webkitfullscreenchange", handleFullscreenChange);
    return () => {
      doc.removeEventListener("fullscreenchange", handleFullscreenChange);
      doc.removeEventListener("webkitfullscreenchange", handleFullscreenChange);
    };
  }, [handleFullscreenChange]);

  // A failed request only reaches us as an event in some browsers, so gate it
  // on the request we made; the toolbar link is the fallback instead of window.open.
  useEffect(() => {
    const doc: EventTarget = document;
    const handleFullscreenError = () => {
      if (!fullscreenRequestRef.current) return;
      fullscreenRequestRef.current = false;
      setFullscreenFailed(true);
    };
    doc.addEventListener("fullscreenerror", handleFullscreenError);
    doc.addEventListener("webkitfullscreenerror", handleFullscreenError);
    return () => {
      fullscreenRequestRef.current = false;
      doc.removeEventListener("fullscreenerror", handleFullscreenError);
      doc.removeEventListener("webkitfullscreenerror", handleFullscreenError);
    };
  }, []);

  // Move focus only when fullscreen actually toggles. A "skip first run" flag
  // breaks under Strict Mode's double-run and focused the button on load.
  const wasFullscreen = useRef(isFullscreen);
  useEffect(() => {
    if (wasFullscreen.current === isFullscreen) return;
    wasFullscreen.current = isFullscreen;
    if (isFullscreen) exitButtonRef.current?.focus();
    else fullscreenButtonRef.current?.focus();
  }, [isFullscreen]);

  const syncPreviewTheme = useCallback(() => {
    if (resolvedTheme !== "light" && resolvedTheme !== "dark") return;
    iframeRef.current?.contentWindow?.postMessage(
      { type: "kickui:preview-theme", theme: resolvedTheme },
      window.location.origin,
    );
  }, [resolvedTheme]);

  useEffect(() => {
    syncPreviewTheme();
    const handleReady = (event: MessageEvent) => {
      if (
        event.origin === window.location.origin &&
        event.source === iframeRef.current?.contentWindow &&
        event.data?.type === "kickui:preview-ready"
      ) {
        setIsSpinning(false);
        syncPreviewTheme();
      }
    };
    window.addEventListener("message", handleReady);
    iframeRef.current?.contentWindow?.postMessage(
      { type: "kickui:request-preview-ready" },
      window.location.origin,
    );
    return () => window.removeEventListener("message", handleReady);
  }, [frameKey, syncPreviewTheme]);

  return (
    <Tabs
      value={activeTab}
      onValueChange={(value) => {
        setFullscreenFailed(false);
        setActiveTab(value);
      }}
      className={cn("my-6 w-full", className)}
    >
      <div className="flex flex-wrap items-center gap-2 md:flex-nowrap">
        <TabsList className="kick-well order-1 inline-flex h-9 shrink-0 items-center rounded-(--kick-radius) bg-transparent p-[3px]">
          <TabsTrigger value="preview" className={tabTriggerClass}>
            Preview
          </TabsTrigger>
          <TabsTrigger value="code" className={tabTriggerClass}>
            Code
          </TabsTrigger>
        </TabsList>

        {installCommand && (
          <div className="order-3 min-w-0 basis-full md:order-2 md:flex-initial md:basis-auto">
            <CopyInstallCommand command={installCommand} />
          </div>
        )}

        <div
          aria-hidden={activeTab !== "preview"}
          className={cn(
            "order-2 ml-auto flex shrink-0 items-center gap-2 md:order-3",
            activeTab !== "preview" && "invisible",
          )}
        >
          <div
            role="group"
            aria-label="Preview viewport"
            className="kick-well flex h-9 items-center rounded-(--kick-radius) p-[3px]"
          >
            {viewports.map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                type="button"
                aria-label={`${label} preview`}
                aria-pressed={viewport === value}
                title={`${label} preview`}
                onClick={() => {
                  setFullscreenFailed(false);
                  setViewport(value);
                }}
                className={cn(
                  "text-muted-foreground hover:text-foreground focus-visible:ring-ring flex size-7 items-center justify-center rounded-[calc(var(--kick-radius)-4px)] border border-transparent transition-[color,background-color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] focus-visible:ring-2 focus-visible:outline-none active:scale-[0.97] motion-reduce:active:scale-100",
                  viewport === value &&
                    "text-foreground hover:text-foreground !kick-key",
                )}
              >
                <Icon className="size-4" aria-hidden="true" />
              </button>
            ))}
          </div>
          <KickButton
            type="button"
            size="icon"
            variant="soft"
            bezel
            onClick={handleReload}
            aria-label="Reload preview"
            title="Reload preview"
            className="text-muted-foreground hover:text-foreground"
          >
            <RotateCw
              className={cn(
                "size-4",
                isSpinning && "animate-spin motion-reduce:animate-none",
              )}
              aria-hidden="true"
            />
          </KickButton>
          <KickButton
            type="button"
            size="icon"
            variant="soft"
            bezel
            ref={fullscreenButtonRef}
            onClick={handleFullscreen}
            aria-label="Fullscreen preview"
            title="Fullscreen preview"
            className="text-muted-foreground hover:text-foreground"
          >
            <Maximize2 className="size-4" aria-hidden="true" />
          </KickButton>
          {fullscreenFailed && (
            <KickButton
              asChild
              variant="soft"
              bezel
              className="text-muted-foreground hover:text-foreground px-3 text-xs"
            >
              <a href={`/preview/${slug}`} target="_blank" rel="noopener">
                Open preview in new tab
              </a>
            </KickButton>
          )}
        </div>
      </div>

      <div className="relative mt-4">
        <TabsContent
          ref={containerRef}
          value="preview"
          forceMount
          className={cn(
            "border-border bg-muted/20 relative overflow-hidden rounded-xl border",
            isFullscreen &&
              "bg-background h-screen w-screen rounded-none border-0",
            activeTab !== "preview" && "hidden",
          )}
        >
          <div
            aria-hidden="true"
            className="preview-grid pointer-events-none absolute inset-0"
          />
          {isFullscreen && (
            <button
              type="button"
              ref={exitButtonRef}
              onClick={handleExitFullscreen}
              aria-label="Exit fullscreen"
              title="Exit fullscreen"
              className="border-border bg-background/80 text-muted-foreground hover:text-foreground focus-visible:ring-ring absolute top-3 right-3 z-10 flex size-9 items-center justify-center rounded-lg border shadow-sm backdrop-blur transition-colors focus-visible:ring-2 focus-visible:outline-none"
            >
              <Minimize2 className="size-4" aria-hidden="true" />
            </button>
          )}
          <div
            className={cn(
              "bg-background relative mx-auto w-full transition-[max-width] duration-300",
              selectedWidth && "border-border border-x",
              scale && "@container overflow-hidden sm:h-(--preview-h)",
            )}
            // The 2px is the side borders, so the iframe keeps its exact width.
            style={
              {
                maxWidth: frameWidth ? frameWidth + 2 : undefined,
                "--preview-h": `${previewHeight}px`,
                "--preview-h-mobile": `${mobilePreviewHeight}px`,
                "--scale-wide": scale?.wide,
                "--scale-narrow": scale?.narrow,
              } as CSSProperties
            }
          >
            <iframe
              ref={iframeRef}
              key={frameKey}
              src={`/preview/${slug}`}
              title={`${slug.replaceAll("-", " ")} ${viewport} preview`}
              onLoad={() => {
                setIsSpinning(false);
                syncPreviewTheme();
              }}
              style={{ height: isFullscreen ? "100vh" : undefined }}
              // Visible from first paint: the preview HTML is server-rendered,
              // so waiting for hydration only hid a finished demo.
              className={cn(
                "bg-background block h-(--preview-h) w-full border-0",
                viewport !== "mobile" &&
                  !isFullscreen &&
                  "max-sm:h-(--preview-h-mobile)",
                scale &&
                  "sm:h-[calc(var(--preview-h)/var(--preview-scale))] sm:w-[calc(100%/var(--preview-scale))] sm:origin-top-left sm:scale-(--preview-scale) sm:[--preview-scale:var(--scale-narrow)] sm:@min-[800px]:[--preview-scale:var(--scale-wide)]",
              )}
            />
          </div>
        </TabsContent>

        {activeTab === "preview" && (
          <div className="mt-12 space-y-12 pb-6">{children}</div>
        )}

        {activeTab === "code" && (
          <TabsContent value="code" className="scrollbar-hide" forceMount>
            <CodeExample
              slug={slug}
              title={title}
              dependencies={dependencies}
              registryUrl={registryUrl}
              previewPath={previewPath}
            />
          </TabsContent>
        )}
      </div>
    </Tabs>
  );
}
