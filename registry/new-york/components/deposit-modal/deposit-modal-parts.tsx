"use client";

import * as React from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";

/* -------------------------------------------------------------------------- */
/*  Styles                                                                    */
/* -------------------------------------------------------------------------- */

const GRAIN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='.6'/%3E%3C/svg%3E\")";

export const CSS = `
.dm-root{
  --n:10px;
  --m-top:
    radial-gradient(circle var(--n) at 0 100%,#0000 98%,#000) left/51% 100% no-repeat,
    radial-gradient(circle var(--n) at 100% 100%,#0000 98%,#000) right/51% 100% no-repeat;
  --m-stub:
    radial-gradient(circle var(--n) at 0 0,#0000 98%,#000) left/51% 100% no-repeat,
    radial-gradient(circle var(--n) at 100% 0,#0000 98%,#000) right/51% 100% no-repeat;
  /* Silhouette hairline (right edge included): a plain border would be
     clipped away by the notch masks, so the outline is traced with
     drop-shadow, which follows the full silhouette: straight edges and
     notch curves alike. No scale animation runs on this panel, so the
     shadow layer never resamples mid-animation. */
  filter:drop-shadow(0 0 1px var(--border));
}
.dm-piece{
  position:relative;overflow:hidden;
  background:var(--card);
}
.dm-top{
  border-radius:22px 22px 0 0;
  -webkit-mask:var(--m-top);mask:var(--m-top);
}
.dm-stub{
  border-radius:0 0 22px 22px;
  -webkit-mask:var(--m-stub);mask:var(--m-stub);
}
/* Below this breakpoint the panel docks to the bottom edge (bottom sheet). */
@media (max-width:639px){
  .dm-stub{border-radius:0}
}
.dm-grain::after{
  content:"";position:absolute;inset:0;pointer-events:none;opacity:.05;background-image:${GRAIN};
}
.dm-in{position:relative;z-index:1}
.dm-perf{
  position:absolute;z-index:1;top:0;left:18px;right:18px;
  border-top:1px dashed color-mix(in oklab,var(--foreground) 26%,transparent);
}
.dm-hatch{
  background:color-mix(in oklab,var(--muted) 55%,transparent);
  border-top:1px solid var(--border);
}
.dm-display{font-family:var(--dm-display,var(--font-sans,ui-sans-serif,system-ui,sans-serif))}
.dm-mono{font-family:var(--dm-mono,var(--font-mono,ui-monospace,SFMono-Regular,Menlo,monospace))}
.dm-focus:focus-visible{outline:2px solid var(--net);outline-offset:2px}
`;

// Distance a flick would coast, using the exponential decay iOS scrolling uses.
export function projectFlick(velocity: number, decelerationRate = 0.998) {
  return ((velocity / 1000) * decelerationRate) / (1 - decelerationRate);
}

/* -------------------------------------------------------------------------- */
/*  Hooks                                                                     */
/* -------------------------------------------------------------------------- */

export function useIsSheet() {
  const [sheet, setSheet] = React.useState(false);
  React.useEffect(() => {
    const m = window.matchMedia("(max-width: 639px)");
    const sync = () => setSheet(m.matches);
    sync();
    m.addEventListener("change", sync);
    return () => m.removeEventListener("change", sync);
  }, []);
  return sheet;
}

export function useSecondsLeft(expiresAt?: Date | number) {
  const timestamp = expiresAt == null ? null : +new Date(expiresAt);
  const target =
    timestamp != null && Number.isFinite(timestamp) ? timestamp : null;
  // No clock read during render: prerendering (Next.js cacheComponents)
  // rejects it, and the server's time would never match the client's.
  const [now, setNow] = React.useState<number | null>(null);
  React.useLayoutEffect(() => {
    if (target == null) return;
    const updateNow = () => setNow(Date.now());
    updateNow();
    const id = setInterval(updateNow, 1000);
    return () => clearInterval(id);
  }, [target]);
  return target == null || now == null
    ? null
    : Math.max(0, Math.round((target - now) / 1000));
}

export const formatClock = (s: number) =>
  `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/* -------------------------------------------------------------------------- */
/*  Pieces                                                                    */
/* -------------------------------------------------------------------------- */

/** Icon with a lettered fallback when the image fails to load. */
export const Icon = ({
  src,
  label,
  className,
}: {
  src: string;
  label: string;
  className: string;
}) => {
  const [failed, setFailed] = React.useState(false);
  if (failed) {
    return (
      <span
        aria-hidden
        className={`${className} bg-muted text-muted-foreground grid place-items-center text-[10px] font-semibold`}
      >
        {label.slice(0, 1)}
      </span>
    );
  }
  return (
    <Image
      src={src}
      alt=""
      width={28}
      height={28}
      sizes="28px"
      onError={() => setFailed(true)}
      className={`${className} object-contain`}
    />
  );
};

/**
 * The address on one line with the first and last four characters
 * emphasized. When it does not fit, the middle is cut with an ellipsis; the
 * last four always show. Copy and the button label use the full address.
 */
export const AddressKey = ({ address }: { address: string }) => {
  if (address.length <= 10) return <>{address}</>;
  return (
    <span className="flex min-w-0" title={address}>
      <span className="min-w-0 truncate">
        <span className="text-foreground font-semibold">
          {address.slice(0, 4)}
        </span>
        <span className="text-muted-foreground">{address.slice(4, -4)}</span>
      </span>
      <span className="text-foreground shrink-0 font-semibold">
        {address.slice(-4)}
      </span>
    </span>
  );
};

/** Loading placeholder sized by the real content, so nothing shifts later. */
export function Skeleton({
  loading,
  className,
  children,
}: {
  loading: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  if (!loading) return <>{children}</>;
  return (
    <span className={cn("relative inline-block rounded align-top", className)}>
      <span className="invisible contents">{children}</span>
      <span
        aria-hidden="true"
        className="bg-muted absolute inset-0 animate-pulse rounded-[inherit] motion-reduce:animate-none"
      />
    </span>
  );
}
