import type { RefObject } from "react";
import type {
  IChartApi,
  ISeriesApi,
  MouseEventParams,
  SeriesType,
  Time,
  UTCTimestamp,
} from "lightweight-charts";
import {
  DRAW_COLOR,
  type Drawing,
  type DrawingAnchor,
  type DrawingTool,
} from "./drawings";
import type { DrawingsPrimitive } from "./drawings-primitive";

function pointToAnchor(
  chart: IChartApi,
  series: ISeriesApi<SeriesType, Time>,
  point: { x: number; y: number },
): DrawingAnchor | null {
  const time = chart.timeScale().coordinateToTime(point.x);
  const price = series.coordinateToPrice(point.y);
  if (typeof time !== "number" || price == null) return null;
  return { time: time as UTCTimestamp, price: Number(price) };
}

/** Wires drawing placement and the hover time to a chart; returns a detach. */
export function attachDrawingHandlers(
  chart: IChartApi,
  mainSeries: ISeriesApi<SeriesType, Time>,
  plugin: DrawingsPrimitive,
  {
    toolRef,
    pendingRef,
    lastAnchorRef,
    brushDownRef,
    brushStrokeRef,
    drawingIdRef,
    setPlacing,
    setHoveredTime,
    eraseAt,
    commitDrawing,
  }: {
    toolRef: RefObject<DrawingTool>;
    pendingRef: RefObject<DrawingAnchor | null>;
    lastAnchorRef: RefObject<DrawingAnchor | null>;
    brushDownRef: RefObject<boolean>;
    brushStrokeRef: RefObject<DrawingAnchor[] | null>;
    drawingIdRef: RefObject<number>;
    setPlacing: (placing: boolean) => void;
    setHoveredTime: (time: UTCTimestamp | null) => void;
    eraseAt: (point: { x: number; y: number }) => void;
    commitDrawing: (drawing: Drawing) => void;
  },
) {
  const handleDrawClick = (param: MouseEventParams) => {
    const activeTool = toolRef.current;
    if (activeTool === "cursor" || activeTool === "brush") return;
    if (!param.point || param.paneIndex !== 0) return;
    if (activeTool === "eraser") {
      eraseAt(param.point);
      return;
    }
    const anchor = pointToAnchor(chart, mainSeries, param.point);
    if (!anchor) return;
    if (activeTool === "horizontal") {
      commitDrawing({
        id: drawingIdRef.current,
        kind: "horizontal",
        price: anchor.price,
        color: DRAW_COLOR,
      });
      return;
    }
    if (activeTool === "vertical") {
      commitDrawing({
        id: drawingIdRef.current,
        kind: "vertical",
        time: anchor.time,
        color: DRAW_COLOR,
      });
      return;
    }
    const pending = pendingRef.current;
    if (!pending) {
      pendingRef.current = anchor;
      setPlacing(true);
      return;
    }
    pendingRef.current = null;
    setPlacing(false);
    plugin.setPreview(null);
    const id = drawingIdRef.current;
    if (activeTool === "trend") {
      commitDrawing({
        id,
        kind: "trend",
        p1: pending,
        p2: anchor,
        color: DRAW_COLOR,
      });
    } else if (activeTool === "rectangle") {
      commitDrawing({
        id,
        kind: "rectangle",
        p1: pending,
        p2: anchor,
        color: DRAW_COLOR,
      });
    } else {
      commitDrawing({
        id,
        kind: "fib",
        p1: pending,
        p2: anchor,
        color: DRAW_COLOR,
      });
    }
  };
  chart.subscribeClick(handleDrawClick);

  const handleCrosshair = (param: MouseEventParams) => {
    const activeTool = toolRef.current;
    const onMainPane = param.point != null && param.paneIndex === 0;
    const anchor =
      onMainPane && param.point
        ? pointToAnchor(chart, mainSeries, param.point)
        : null;
    lastAnchorRef.current = anchor;

    // In-progress drawing preview.
    if (
      (activeTool === "trend" ||
        activeTool === "rectangle" ||
        activeTool === "fib") &&
      pendingRef.current &&
      anchor
    ) {
      const pending = pendingRef.current;
      const id = -1;
      if (activeTool === "trend") {
        plugin.setPreview({
          id,
          kind: "trend",
          p1: pending,
          p2: anchor,
          color: DRAW_COLOR,
        });
      } else if (activeTool === "rectangle") {
        plugin.setPreview({
          id,
          kind: "rectangle",
          p1: pending,
          p2: anchor,
          color: DRAW_COLOR,
        });
      } else {
        plugin.setPreview({
          id,
          kind: "fib",
          p1: pending,
          p2: anchor,
          color: DRAW_COLOR,
        });
      }
    } else if (activeTool === "brush") {
      const stroke = brushStrokeRef.current;
      if (brushDownRef.current && anchor) {
        const next = stroke ? [...stroke, anchor] : [anchor];
        brushStrokeRef.current = next;
        plugin.setPreview({
          id: -1,
          kind: "brush",
          points: next,
          color: DRAW_COLOR,
        });
      }
    } else if (!pendingRef.current) {
      plugin.setPreview(null);
    }

    // Only the time is kept: the legend reads that bar from the latest data.
    setHoveredTime((param.time as UTCTimestamp | undefined) ?? null);
  };
  chart.subscribeCrosshairMove(handleCrosshair);

  // Brush uses press-and-drag: native buttons track the gesture, chart
  // events supply the coordinates so no pixel math is needed.
  const element = chart.chartElement();
  const handleMouseDown = (event: MouseEvent) => {
    if (toolRef.current !== "brush" || event.button !== 0) return;
    brushDownRef.current = true;
    const start = lastAnchorRef.current;
    if (start && !brushStrokeRef.current) {
      brushStrokeRef.current = [start];
      plugin.setPreview({
        id: -1,
        kind: "brush",
        points: [start],
        color: DRAW_COLOR,
      });
    }
  };
  const handleMouseUp = (event: MouseEvent) => {
    if (
      event.button !== 0 ||
      toolRef.current !== "brush" ||
      !brushDownRef.current
    )
      return;
    brushDownRef.current = false;
    const stroke = brushStrokeRef.current;
    brushStrokeRef.current = null;
    plugin.setPreview(null);
    if (stroke && stroke.length > 1) {
      commitDrawing({
        id: drawingIdRef.current,
        kind: "brush",
        points: stroke,
        color: DRAW_COLOR,
      });
    }
  };
  element.addEventListener("mousedown", handleMouseDown);
  window.addEventListener("mouseup", handleMouseUp);

  return () => {
    element.removeEventListener("mousedown", handleMouseDown);
    window.removeEventListener("mouseup", handleMouseUp);
    chart.unsubscribeCrosshairMove(handleCrosshair);
    chart.unsubscribeClick(handleDrawClick);
  };
}
