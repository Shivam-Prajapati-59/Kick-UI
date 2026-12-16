import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent as ReactKeyboardEvent,
  type RefObject,
} from "react";
import {
  Activity,
  AreaChart,
  BarChart3,
  Camera,
  CandlestickChart,
  ChartNoAxesCombined,
  Check,
  Circle,
  LineChart,
  Maximize2,
  Minimize2,
  RotateCcw,
  type LucideIcon,
} from "lucide-react";
import {
  CHART_TYPES,
  INDICATORS,
  type ChartType,
  type IndicatorId,
} from "./trading-chart-utils";

const CHART_TYPE_ICONS: Record<ChartType, LucideIcon> = {
  candles: CandlestickChart,
  hollow: Circle,
  bars: BarChart3,
  line: LineChart,
  area: AreaChart,
  heikinAshi: ChartNoAxesCombined,
};

// A wrapped toolbar can leave a trigger near the card's left edge, where a
// right-aligned menu would be clipped. Re-run when the card resizes.
function keepMenuInCard(menu: HTMLDivElement | null) {
  const card = menu?.closest("[data-chart-card]");
  if (!menu || !card) return;
  const position = () => {
    // Measure from the CSS defaults, not from the last clamped position.
    menu.style.left = "";
    menu.style.right = "";
    menu.style.top = "";
    menu.style.bottom = "";
    menu.style.maxHeight = "";
    const cardRect = card.getBoundingClientRect();
    const parentRect = menu.parentElement!.getBoundingClientRect();
    const inset = 8;
    const availableWidth = Math.max(0, cardRect.width - inset * 2);
    menu.style.boxSizing = "border-box";
    menu.style.minWidth = `${Math.min(176, availableWidth)}px`;
    menu.style.maxWidth = `${availableWidth}px`;
    const menuRect = menu.getBoundingClientRect();
    const minLeft = cardRect.left + inset;
    const maxLeft = cardRect.right - inset - menuRect.width;
    const left = Math.min(
      Math.max(menuRect.left, minLeft),
      Math.max(minLeft, maxLeft),
    );
    menu.style.left = `${left - parentRect.left}px`;
    menu.style.right = "auto";

    const below = Math.max(
      0,
      cardRect.bottom - (parentRect.bottom + 4) - inset,
    );
    const above = Math.max(0, parentRect.top - cardRect.top - 4 - inset);
    const openUp = menuRect.height > below && above > below;
    menu.style.top = openUp ? "auto" : "calc(100% + 4px)";
    menu.style.bottom = openUp ? "calc(100% + 4px)" : "auto";
    menu.style.maxHeight = `${openUp ? above : below}px`;
  };
  position();
  const observer = new ResizeObserver(position);
  observer.observe(card);
  return () => observer.disconnect();
}

const subscribeNever = () => () => {};

/** Fullscreen state of the chart card. */
export function useFullscreen(cardRef: RefObject<HTMLDivElement | null>) {
  const [active, setActive] = useState(false);
  const [failed, setFailed] = useState(false);
  const supported = useSyncExternalStore(
    subscribeNever,
    () => Boolean(document.fullscreenEnabled),
    () => false,
  );
  const toggle = useCallback(() => {
    const el = cardRef.current;
    if (!el) return;
    setFailed(false);
    // Only exit a session this card owns; a fullscreen host keeps its own.
    const request =
      document.fullscreenElement === el
        ? document.exitFullscreen()
        : el.requestFullscreen();
    request.catch(() => setFailed(true));
  }, [cardRef]);

  /* ---- track whether this card is the fullscreen element ---- */
  useEffect(() => {
    const onFullscreenChange = () => {
      const card = cardRef.current;
      setActive(card !== null && document.fullscreenElement === card);
      setFailed(false);
    };
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () =>
      document.removeEventListener("fullscreenchange", onFullscreenChange);
  }, [cardRef]);

  return { supported, active, failed, toggle };
}

export function useChartMenus(showChartToolbar: boolean) {
  const [openMenu, setOpenMenu] = useState<"chartType" | "indicators" | null>(
    null,
  );
  if (!showChartToolbar && openMenu !== null) setOpenMenu(null);
  const visibleOpenMenu = showChartToolbar ? openMenu : null;
  const chartTypeMenuRef = useRef<HTMLDivElement>(null);
  const indicatorsMenuRef = useRef<HTMLDivElement>(null);

  /** Closes the open toolbar menu and hands focus back to its trigger. */
  const closeMenu = useCallback(() => {
    const root =
      visibleOpenMenu === "chartType" ? chartTypeMenuRef : indicatorsMenuRef;
    root.current?.querySelector<HTMLElement>('[aria-haspopup="menu"]')?.focus();
    setOpenMenu(null);
  }, [visibleOpenMenu]);

  const handleMenuKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    // Tab then moves on from the trigger.
    if (event.key === "Tab") {
      closeMenu();
      return;
    }
    const items = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>('[role^="menuitem"]'),
    );
    const current = items.indexOf(document.activeElement as HTMLElement);
    let next: number;
    if (event.key === "ArrowDown") next = current + 1;
    else if (event.key === "ArrowUp") next = current - 1;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = items.length - 1;
    else return;
    event.preventDefault();
    items[(next + items.length) % items.length]?.focus();
  };

  /* ---- an opened menu takes focus ---- */
  useEffect(() => {
    if (visibleOpenMenu === null) return;
    const root =
      visibleOpenMenu === "chartType" ? chartTypeMenuRef : indicatorsMenuRef;
    root.current?.querySelector<HTMLElement>('[role^="menuitem"]')?.focus();
  }, [visibleOpenMenu]);

  /* ---- close popovers on outside click ---- */
  useEffect(() => {
    if (visibleOpenMenu === null) return;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        chartTypeMenuRef.current?.contains(target) ||
        indicatorsMenuRef.current?.contains(target)
      ) {
        return;
      }
      setOpenMenu(null);
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [visibleOpenMenu]);

  return {
    visibleOpenMenu,
    setOpenMenu,
    closeMenu,
    handleMenuKeyDown,
    chartTypeMenuRef,
    indicatorsMenuRef,
  };
}

export function ChartToolbar({
  menus,
  activeChartType,
  selectChartType,
  activeIndicators,
  toggleIndicator,
  logScale,
  toggleLogScale,
  fitChart,
  takeScreenshot,
  showData,
  toggleFullscreen,
  canFullscreen,
  isFullscreen,
}: {
  menus: ReturnType<typeof useChartMenus>;
  activeChartType: ChartType;
  selectChartType: (type: ChartType) => void;
  activeIndicators: IndicatorId[];
  toggleIndicator: (id: IndicatorId) => void;
  logScale: boolean;
  toggleLogScale: () => void;
  fitChart: () => void;
  takeScreenshot: () => void;
  showData: boolean;
  toggleFullscreen: () => void;
  canFullscreen: boolean;
  isFullscreen: boolean;
}) {
  const {
    visibleOpenMenu,
    setOpenMenu,
    closeMenu,
    handleMenuKeyDown,
    chartTypeMenuRef,
    indicatorsMenuRef,
  } = menus;
  const ChartTypeIcon = CHART_TYPE_ICONS[activeChartType];

  return (
    <div className="flex flex-wrap items-center gap-1">
      <div className="relative" ref={chartTypeMenuRef}>
        <button
          type="button"
          aria-haspopup="menu"
          aria-expanded={visibleOpenMenu === "chartType"}
          onClick={() =>
            setOpenMenu((current) =>
              current === "chartType" ? null : "chartType",
            )
          }
          className="text-muted-foreground hover:text-foreground hover:bg-muted focus-visible:ring-ring inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs font-medium transition-colors outline-none focus-visible:ring-2"
        >
          <ChartTypeIcon className="h-3.5 w-3.5" />
          {CHART_TYPES.find((entry) => entry.id === activeChartType)?.label}
        </button>
        {visibleOpenMenu === "chartType" && (
          <div
            role="menu"
            ref={keepMenuInCard}
            aria-label="Chart type"
            onKeyDown={handleMenuKeyDown}
            className="border-border bg-popover absolute top-full right-0 z-30 mt-1 max-h-[calc(100%-8px)] min-w-[11rem] overflow-y-auto rounded-lg border p-1 shadow-lg"
          >
            {CHART_TYPES.map(({ id, label }) => {
              const Icon = CHART_TYPE_ICONS[id];
              const selected = activeChartType === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="menuitemradio"
                  tabIndex={-1}
                  aria-checked={selected}
                  onClick={() => {
                    selectChartType(id);
                    closeMenu();
                  }}
                  className="text-foreground hover:bg-muted focus-visible:bg-muted focus-visible:ring-ring flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs outline-none focus-visible:ring-2"
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                  {selected ? (
                    <Check className="ml-auto h-3 w-3" aria-hidden="true" />
                  ) : null}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="relative" ref={indicatorsMenuRef}>
        <button
          type="button"
          aria-haspopup="menu"
          aria-expanded={visibleOpenMenu === "indicators"}
          onClick={() =>
            setOpenMenu((current) =>
              current === "indicators" ? null : "indicators",
            )
          }
          className="text-muted-foreground hover:text-foreground hover:bg-muted focus-visible:ring-ring inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs font-medium transition-colors outline-none focus-visible:ring-2"
        >
          <Activity className="h-3.5 w-3.5" />
          Indicators
          {activeIndicators.length > 0 && (
            <span className="text-muted-foreground">
              {activeIndicators.length}
            </span>
          )}
        </button>
        {visibleOpenMenu === "indicators" && (
          <div
            ref={keepMenuInCard}
            role="menu"
            aria-label="Indicators"
            onKeyDown={handleMenuKeyDown}
            className="border-border bg-popover absolute top-full right-0 z-30 mt-1 max-h-[calc(100%-8px)] min-w-[11rem] overflow-y-auto rounded-lg border p-1 shadow-lg"
          >
            {INDICATORS.map(({ id, label }) => {
              const checked = activeIndicators.includes(id);
              return (
                <button
                  key={id}
                  type="button"
                  role="menuitemcheckbox"
                  tabIndex={-1}
                  aria-checked={checked}
                  onClick={() => toggleIndicator(id)}
                  className="text-foreground hover:bg-muted focus-visible:bg-muted focus-visible:ring-ring flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs outline-none focus-visible:ring-2"
                >
                  {label}
                  {checked ? (
                    <Check className="ml-auto h-3 w-3" aria-hidden="true" />
                  ) : null}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <button
        type="button"
        aria-pressed={logScale}
        onClick={toggleLogScale}
        className="text-muted-foreground hover:text-foreground hover:bg-muted focus-visible:ring-ring h-7 rounded-md px-2 text-xs font-medium transition-colors outline-none focus-visible:ring-2"
      >
        Log
      </button>
      <button
        type="button"
        onClick={fitChart}
        title="Auto fit"
        aria-label="Auto fit"
        className="text-muted-foreground hover:text-foreground hover:bg-muted focus-visible:ring-ring inline-flex h-7 w-7 items-center justify-center rounded-md transition-colors outline-none focus-visible:ring-2"
      >
        <RotateCcw className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={takeScreenshot}
        disabled={!showData}
        title="Screenshot chart"
        aria-label="Screenshot chart"
        className="text-muted-foreground hover:text-foreground hover:bg-muted focus-visible:ring-ring inline-flex h-7 w-7 items-center justify-center rounded-md transition-colors outline-none focus-visible:ring-2 disabled:pointer-events-none disabled:opacity-40"
      >
        <Camera className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={toggleFullscreen}
        disabled={!canFullscreen}
        title={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
        aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
        className="text-muted-foreground hover:text-foreground hover:bg-muted focus-visible:ring-ring inline-flex h-7 w-7 items-center justify-center rounded-md transition-colors outline-none focus-visible:ring-2 disabled:pointer-events-none disabled:opacity-40"
      >
        {isFullscreen ? (
          <Minimize2 className="h-3.5 w-3.5" />
        ) : (
          <Maximize2 className="h-3.5 w-3.5" />
        )}
      </button>
    </div>
  );
}
