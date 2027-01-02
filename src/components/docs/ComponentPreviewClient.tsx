"use client";

import {
  useState,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
  type RefObject,
} from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { Maximize2, Monitor, RotateCw, Smartphone, Tablet } from "lucide-react";
import { CopyInstallCommand } from "./CopyInstallCommand";
import { ViewBar } from "./ViewBar";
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
  title: string;
  /** Address of this docs page. */
  docsPath: string;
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

const GLIDE =
  "duration-[420ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none";
const MIN_WIDTH = 320;

/** Grip beside the centred preview. Both sides move together. */
function ResizeHandle({
  side,
  width,
  panelRef,
  dragging,
  onDraggingChange,
  onWidthChange,
}: {
  side: "left" | "right";
  width: number | null;
  panelRef: RefObject<HTMLDivElement | null>;
  dragging: boolean;
  onDraggingChange: (dragging: boolean) => void;
  onWidthChange: (width: number | null) => void;
}) {
  const start = useRef({ x: 0, width: 0 });
  const right = side === "right";

  const resize = (next: number) => {
    const frame = panelRef.current?.parentElement;
    if (!frame) return;
    const style = getComputedStyle(frame);
    const max =
      frame.clientWidth -
      parseFloat(style.paddingLeft) -
      parseFloat(style.paddingRight);
    const preset = viewports.find(
      (item) => item.width && Math.abs(item.width - next) < 6,
    )?.width;
    if (next >= max - 2) onWidthChange(null);
    else onWidthChange(preset ?? Math.max(MIN_WIDTH, Math.round(next)));
  };
  const stop = () => onDraggingChange(false);

  return (
    <div
      role={right ? "separator" : undefined}
      aria-hidden={right ? undefined : true}
      aria-label={right ? "Preview width" : undefined}
      aria-orientation={right ? "vertical" : undefined}
      aria-valuemin={right ? MIN_WIDTH : undefined}
      aria-valuemax={right ? 1000 : undefined}
      aria-valuenow={right ? (width ?? 1000) : undefined}
      aria-valuetext={right ? (width ? `${width}px` : "Full width") : undefined}
      tabIndex={right ? 0 : undefined}
      title="Drag to resize, double-click to reset"
      onPointerDown={(event) => {
        if (event.button !== 0 || !panelRef.current) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        start.current = {
          x: event.clientX,
          width: panelRef.current.offsetWidth,
        };
        onDraggingChange(true);
      }}
      onPointerMove={(event) => {
        if (
          !dragging ||
          !event.currentTarget.hasPointerCapture(event.pointerId)
        )
          return;
        const moved = (event.clientX - start.current.x) * (right ? 2 : -2);
        // A still press or double-click keeps the width.
        if (moved !== 0) resize(start.current.width + moved);
      }}
      onLostPointerCapture={stop}
      onDoubleClick={() => onWidthChange(null)}
      onKeyDown={(event) => {
        const step = event.shiftKey ? 50 : 10;
        const current = panelRef.current?.offsetWidth ?? MIN_WIDTH;
        const next = {
          ArrowLeft: current - step,
          ArrowRight: current + step,
          Home: MIN_WIDTH,
          End: Infinity,
        }[event.key];
        if (next === undefined) return;
        event.preventDefault();
        // Keys move the panel at once, like a drag.
        onDraggingChange(true);
        resize(next);
      }}
      onKeyUp={stop}
      onBlur={stop}
      className={cn(
        "group absolute inset-y-0 z-10 flex w-4 cursor-ew-resize touch-none items-center justify-center outline-none max-lg:hidden",
        right ? "left-1/2" : "right-1/2",
        !dragging && "transition-[translate]",
        GLIDE,
      )}
      // Half the panel's width away from the centre.
      style={{
        translate: `calc(${right ? "" : "-1 * "}min(100cqw, ${width ?? 9999}px) / 2)`,
      }}
    >
      <span
        className={cn(
          "bg-muted-foreground/35 group-hover:bg-muted-foreground/70 group-focus-visible:bg-foreground h-10 w-1 rounded-full transition-[background-color,scale] duration-150 ease-out group-hover:scale-y-125 motion-reduce:transition-none",
          dragging && "bg-foreground! scale-y-125",
        )}
      />
    </div>
  );
}

// The full-page view links here with #code to open the Code tab.
const subscribeToHash = (onChange: () => void) => {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
};

export function ComponentPreviewClient({
  slug,
  title,
  docsPath,
  installCommand,
  dependencies,
  registryUrl,
  previewPath,
  fullPreview = false,
  className,
  children,
}: ComponentPreviewClientProps) {
  const linkedTab = useSyncExternalStore(
    subscribeToHash,
    () => (window.location.hash === "#code" ? "code" : "preview"),
    () => "preview",
  );
  const [chosenTab, setChosenTab] = useState<string | null>(null);
  // Full page is this same preview grown over the docs, so nothing reloads.
  // The address decides, which makes browser Back and Forward work too.
  const viewPath = `/view/${slug}`;
  const pathname = usePathname();
  const full = pathname === viewPath;
  const activeTab = full ? "preview" : (chosenTab ?? linkedTab);
  const [previewKey, setPreviewKey] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  // Preview width in px, or null to fill the frame.
  const [width, setWidth] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  // Widths glide only after a click on a size, not when full page closes.
  const [gliding, setGliding] = useState(false);
  const expandRef = useRef<HTMLAnchorElement>(null);
  const trayRef = useRef<HTMLDivElement>(null);
  const finishOpening = useRef<(() => void) | null>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const widthLabelRef = useRef<HTMLSpanElement>(null);
  const { resolvedTheme } = useTheme();
  const viewport: PreviewViewport =
    width === null ? "desktop" : width < 640 ? "mobile" : "tablet";
  const previewHeight = getPreviewHeight(slug, viewport, fullPreview);
  const mobilePreviewHeight = getPreviewHeight(slug, "mobile", fullPreview);
  // Phones and full page show the block at full size.
  const scale = full || viewport === "mobile" ? undefined : previewScales[slug];
  const frameWidth = width && width * (scale?.narrow ?? 1);
  // Scaled-down sections change size between widths, so they keep the presets.
  const resizable = !full && !previewScales[slug];
  const frameKey = `${slug}-${previewKey}`;

  const handleReload = useCallback(() => {
    setIsSpinning(true);
    setPreviewKey((k) => k + 1);
  }, []);

  // Names the tray for one page transition, so the browser morphs it.
  const morphTray = useCallback(() => {
    const tray = trayRef.current;
    if (!tray) return;
    tray.style.viewTransitionName = "preview";
    setTimeout(() => (tray.style.viewTransitionName = ""), 1000);
  }, []);

  const openFull = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      return;
    event.preventDefault();
    setGliding(false);
    const open = () => window.history.pushState(null, "", viewPath);
    if (
      !document.startViewTransition ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      open();
      return;
    }
    morphTray();
    document.startViewTransition(
      () =>
        new Promise<void>((resolve) => {
          finishOpening.current = resolve;
          open();
        }),
    );
  };
  const closeFull = (event: MouseEvent) => {
    event.preventDefault();
    window.history.back();
  };

  useLayoutEffect(() => {
    finishOpening.current?.();
    finishOpening.current = null;
    const tray = trayRef.current;
    if (!full || !tray) return;
    const expandButton = expandRef.current;
    document.documentElement.classList.add("full-view");
    // Everything outside the preview is covered, so keep the keyboard out of it.
    const covered: Element[] = [];
    for (
      let node: Element = tray;
      node.parentElement && node !== document.body;
      node = node.parentElement
    )
      for (const sibling of node.parentElement.children)
        if (sibling !== node && !sibling.hasAttribute("inert")) {
          sibling.setAttribute("inert", "");
          covered.push(sibling);
        }
    tray.querySelector<HTMLElement>("nav a")?.focus({ preventScroll: true });
    return () => {
      document.documentElement.classList.remove("full-view");
      for (const element of covered) element.removeAttribute("inert");
      expandButton?.focus({ preventScroll: true });
    };
  }, [full]);

  // A #code link followed later wins over the tab picked before it.
  useEffect(() => {
    const handleHash = () => {
      if (window.location.hash === "#code") setChosenTab(null);
    };
    window.addEventListener("hashchange", handleHash);
    return () => window.removeEventListener("hashchange", handleHash);
  }, []);

  // next-view-transitions runs the transition when the address goes back.
  useEffect(() => {
    const handlePopState = () => {
      if (full || window.location.pathname === viewPath) morphTray();
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [full, viewPath, morphTray]);

  // Gives tall demos room for the bar, as on the real full page.
  const syncFull = useCallback(() => {
    iframeRef.current?.contentDocument?.documentElement.classList.toggle(
      "full-view",
      full,
    );
  }, [full]);
  useLayoutEffect(syncFull, [syncFull]);

  // The label reads the real width, so it counts along while the panel moves.
  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;
    const observer = new ResizeObserver(() => {
      if (widthLabelRef.current && iframe.offsetWidth > 0)
        widthLabelRef.current.textContent = `${iframe.offsetWidth}px`;
    });
    observer.observe(iframe);
    return () => observer.disconnect();
  }, [frameKey]);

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
      onValueChange={setChosenTab}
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
          <span
            ref={widthLabelRef}
            aria-hidden="true"
            className="text-muted-foreground w-12 text-right text-[13px] tabular-nums max-lg:hidden"
          />
          <div
            role="group"
            aria-label="Preview viewport"
            className="kick-well flex h-9 items-center rounded-(--kick-radius) p-[3px]"
          >
            {viewports.map(({ value, label, width: preset, icon: Icon }) => (
              <button
                key={value}
                type="button"
                aria-label={`${label} preview`}
                aria-pressed={width === preset}
                title={`${label} preview`}
                onClick={() => {
                  setGliding(true);
                  setWidth(preset);
                }}
                className={cn(
                  "text-muted-foreground hover:text-foreground focus-visible:ring-ring flex size-7 items-center justify-center rounded-[calc(var(--kick-radius)-4px)] border border-transparent transition-[color,background-color,scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] focus-visible:ring-2 focus-visible:outline-none active:scale-[0.97] motion-reduce:active:scale-100",
                  width === preset &&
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
            asChild
            size="icon"
            variant="soft"
            bezel
            className="text-muted-foreground hover:text-foreground"
          >
            <Link
              ref={expandRef}
              href={viewPath}
              prefetch={false}
              onClick={openFull}
              aria-label="Open full page"
              title="Open full page"
            >
              <Maximize2 className="size-4" aria-hidden="true" />
            </Link>
          </KickButton>
        </div>
      </div>

      <div className="relative mt-4">
        <TabsContent
          ref={trayRef}
          value="preview"
          forceMount
          className={cn(
            "bg-card @container relative overflow-hidden rounded-[18px] p-1.5 lg:px-4",
            full && "fixed inset-0 z-[100] rounded-none p-0 lg:px-0",
            activeTab !== "preview" && "hidden",
          )}
        >
          {resizable &&
            (["left", "right"] as const).map((side) => (
              <ResizeHandle
                key={side}
                side={side}
                width={width}
                panelRef={panelRef}
                dragging={dragging}
                onDraggingChange={(next) => {
                  setGliding(true);
                  setDragging(next);
                }}
                onWidthChange={setWidth}
              />
            ))}
          <div
            ref={panelRef}
            className={cn(
              "bg-background relative mx-auto h-(--preview-h) overflow-hidden rounded-xl max-sm:h-(--preview-h-mobile)",
              full && "h-full rounded-none max-sm:h-full",
              gliding && GLIDE,
              gliding &&
                (dragging
                  ? "transition-[height]"
                  : "transition-[width,height]"),
              scale && "@container",
            )}
            style={
              {
                width:
                  frameWidth && !full ? `min(100%, ${frameWidth}px)` : "100%",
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
                syncFull();
              }}
              // Visible from first paint: the preview HTML is server-rendered,
              // so waiting for hydration only hid a finished demo.
              className={cn(
                "bg-background block h-full w-full border-0",
                // Otherwise the preview takes the pointer mid-drag.
                dragging && "pointer-events-none",
                scale &&
                  "sm:h-[calc(100%/var(--preview-scale))] sm:w-[calc(100%/var(--preview-scale))] sm:origin-top-left sm:scale-(--preview-scale) sm:[--preview-scale:var(--scale-narrow)] sm:@min-[800px]:[--preview-scale:var(--scale-wide)]",
              )}
            />
          </div>
          {full ? (
            <ViewBar
              title={title}
              href={docsPath}
              onBack={closeFull}
              onCode={(event) => {
                setChosenTab("code");
                closeFull(event);
              }}
            />
          ) : null}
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
