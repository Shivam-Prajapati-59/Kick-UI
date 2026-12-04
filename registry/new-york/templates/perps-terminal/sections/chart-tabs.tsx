"use client";

import { Fragment, useId, useRef, useState, type KeyboardEvent } from "react";
import type { Market } from "../market";
import { ChartPanel, type ChartLine } from "./chart-panel";
import { DepthChart } from "./depth-chart";
import { FundingChart } from "./funding-chart";

type View = "price" | "funding" | "depth";

const VIEWS: { id: View; label: string }[] = [
  { id: "price", label: "Price" },
  { id: "funding", label: "Funding" },
  { id: "depth", label: "Depth" },
];

const FOCUS_RING =
  "rounded-sm outline-none focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-(--terminal-accent)";

export function ChartTabs({
  market,
  interval,
  onIntervalChange,
  lines,
}: {
  market: Market;
  interval: string;
  onIntervalChange: (id: string) => void;
  lines?: ChartLine[];
}) {
  const [view, setView] = useState<View>("price");
  const chartId = useId();
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const tabId = (id: View) => `${chartId}-tab-${id}`;
  const panelId = (id: View) => `${chartId}-view-${id}`;

  const onKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    const last = VIEWS.length - 1;
    let next = -1;
    if (event.key === "ArrowRight") next = index === last ? 0 : index + 1;
    else if (event.key === "ArrowLeft") next = index === 0 ? last : index - 1;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = last;
    if (next < 0) return;
    event.preventDefault();
    setView(VIEWS[next].id);
    tabRefs.current[next]?.focus();
  };

  return (
    <div className="flex min-w-0 flex-col gap-1.5 lg:min-h-0 lg:flex-1">
      <div
        role="tablist"
        aria-label="Chart view"
        className="flex h-6 shrink-0 items-center gap-3 px-1 text-sm"
      >
        {VIEWS.map((item, index) => {
          const active = view === item.id;
          return (
            <Fragment key={item.id}>
              {index > 0 ? (
                <span aria-hidden="true" className="bg-border h-4 w-px" />
              ) : null}
              <button
                ref={(node) => {
                  tabRefs.current[index] = node;
                }}
                type="button"
                role="tab"
                id={tabId(item.id)}
                aria-selected={active}
                aria-controls={panelId(item.id)}
                tabIndex={active ? 0 : -1}
                onClick={() => setView(item.id)}
                onKeyDown={(event) => onKeyDown(event, index)}
                className={`whitespace-nowrap transition-colors duration-150 ${FOCUS_RING} ${
                  active
                    ? "text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {item.label}
              </button>
            </Fragment>
          );
        })}
      </div>

      {/* The price chart stays mounted and in flow, so drawings and candles
          survive a tab switch and every view gets its height: Funding and
          Depth cover it instead of resizing the column. */}
      <div className="relative flex min-w-0 flex-col lg:min-h-0 lg:flex-1">
        <div
          role="tabpanel"
          id={panelId("price")}
          aria-labelledby={tabId("price")}
          inert={view !== "price"}
          className={`flex min-w-0 flex-col lg:min-h-0 lg:flex-1 ${
            view === "price" ? "" : "invisible"
          }`}
        >
          <ChartPanel
            market={market}
            interval={interval}
            onIntervalChange={onIntervalChange}
            lines={lines}
          />
        </div>
        {/* Funding/Depth panels always exist (hidden when inactive) so the
            tabs' targets stay in the DOM; only the active chart body mounts.
            The class swap covers apps without Preflight, where `flex` would
            override the `hidden` attribute. */}
        <div
          role="tabpanel"
          id={panelId("funding")}
          aria-labelledby={tabId("funding")}
          hidden={view !== "funding"}
          // Spot markets show only text here, so the panel takes the tab stop.
          tabIndex={market.kind === "spot" ? 0 : undefined}
          className={`absolute inset-0 min-w-0 flex-col ${
            view === "funding" ? "flex" : "hidden"
          }`}
        >
          {view === "funding" ? <FundingChart market={market} /> : null}
        </div>
        <div
          role="tabpanel"
          id={panelId("depth")}
          aria-labelledby={tabId("depth")}
          hidden={view !== "depth"}
          className={`absolute inset-0 min-w-0 flex-col ${
            view === "depth" ? "flex" : "hidden"
          }`}
        >
          {view === "depth" ? (
            <DepthChart coin={market.coin} mid={market.midPx} />
          ) : null}
        </div>
      </div>
    </div>
  );
}
