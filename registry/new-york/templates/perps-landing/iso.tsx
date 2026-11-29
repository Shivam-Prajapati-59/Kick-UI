import type { CSSProperties, ReactNode } from "react";

/**
 * Tiny isometric toolkit. World units: x runs down-right, y runs down-left,
 * z runs up. Every drawing in the template is built from `IsoBox`es.
 */
const COS = Math.cos(Math.PI / 6);
const SIN = Math.sin(Math.PI / 6);

export type IsoTone =
  "paper" | "accent" | "ghost" | "night" | "nightAccent" | "long" | "short";

export interface IsoBoxSpec {
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
  h: number;
  tone?: IsoTone;
}

// Fills read template variables, so light and dark themes both work.
const TONES: Record<
  IsoTone,
  { top: string; left: string; right: string; stroke: string }
> = {
  paper: {
    top: "var(--background)",
    left: "color-mix(in oklch, var(--foreground) 7%, var(--background))",
    right: "color-mix(in oklch, var(--foreground) 15%, var(--background))",
    stroke: "var(--foreground)",
  },
  accent: {
    top: "color-mix(in oklch, var(--halyard-accent) 70%, white)",
    left: "var(--halyard-accent)",
    right: "color-mix(in oklch, var(--halyard-accent) 72%, black)",
    stroke: "var(--foreground)",
  },
  ghost: {
    top: "transparent",
    left: "transparent",
    right: "transparent",
    stroke: "color-mix(in oklch, var(--foreground) 28%, transparent)",
  },
  night: {
    top: "color-mix(in oklch, var(--night-fg) 16%, var(--night-bg))",
    left: "color-mix(in oklch, var(--night-fg) 9%, var(--night-bg))",
    right: "color-mix(in oklch, var(--night-fg) 4%, var(--night-bg))",
    stroke: "color-mix(in oklch, var(--night-fg) 50%, transparent)",
  },
  nightAccent: {
    top: "color-mix(in oklch, var(--halyard-accent) 70%, white)",
    left: "var(--halyard-accent)",
    right: "color-mix(in oklch, var(--halyard-accent) 72%, black)",
    stroke: "var(--night-bg)",
  },
  long: {
    top: "color-mix(in oklch, var(--halyard-long) 55%, white)",
    left: "var(--halyard-long)",
    right: "color-mix(in oklch, var(--halyard-long) 72%, black)",
    stroke: "var(--foreground)",
  },
  short: {
    top: "color-mix(in oklch, var(--halyard-short) 55%, white)",
    left: "var(--halyard-short)",
    right: "color-mix(in oklch, var(--halyard-short) 72%, black)",
    stroke: "var(--foreground)",
  },
};

export function iso(x: number, y: number, z: number, scale: number) {
  return [(x - y) * COS * scale, (x + y) * SIN * scale - z * scale] as const;
}

function pts(scale: number, list: [number, number, number][]) {
  return list
    .map(([x, y, z]) => iso(x, y, z, scale))
    .map(([a, b]) => `${a.toFixed(2)},${b.toFixed(2)}`)
    .join(" ");
}

export function IsoBox({ box, scale }: { box: IsoBoxSpec; scale: number }) {
  const { x, y, z, w, d, h, tone = "paper" } = box;
  const t = TONES[tone];
  const common = {
    stroke: t.stroke,
    strokeWidth: 1,
    strokeLinejoin: "round" as const,
    vectorEffect: "non-scaling-stroke" as const,
  };
  return (
    <g>
      <polygon
        {...common}
        fill={t.left}
        points={pts(scale, [
          [x, y + d, z],
          [x + w, y + d, z],
          [x + w, y + d, z + h],
          [x, y + d, z + h],
        ])}
      />
      <polygon
        {...common}
        fill={t.right}
        points={pts(scale, [
          [x + w, y, z],
          [x + w, y + d, z],
          [x + w, y + d, z + h],
          [x + w, y, z + h],
        ])}
      />
      <polygon
        {...common}
        fill={t.top}
        points={pts(scale, [
          [x, y, z + h],
          [x + w, y, z + h],
          [x + w, y + d, z + h],
          [x, y + d, z + h],
        ])}
      />
    </g>
  );
}

/** Painter's order: far boxes first. */
export function sortBoxes(boxes: IsoBoxSpec[]) {
  return [...boxes].sort(
    (a, b) => a.z + a.x + a.y - (b.z + b.x + b.y) || a.z - b.z,
  );
}

// Boxes rise in a back-to-front wave while the nearest `group/card` is
// hovered or holds focus; accent boxes rise furthest.
const LIFT =
  "transition-transform duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:group-hover/card:[transform:translateY(var(--lift))] motion-safe:group-focus-within/card:[transform:translateY(var(--lift))]";

/** An SVG sized to its content with a little padding. */
export function IsoScene({
  boxes,
  scale,
  label,
  className,
  children,
  underlay,
  pad = 6,
  sort = true,
  lift = false,
}: {
  boxes: IsoBoxSpec[];
  scale: number;
  label?: string;
  className?: string;
  children?: ReactNode;
  /** Drawn before the boxes, so they cover it (footprints, grids). */
  underlay?: ReactNode;
  pad?: number;
  sort?: boolean;
  /** Raise the boxes when a parent `group/card` is hovered or focused. */
  lift?: boolean;
}) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const b of boxes) {
    for (const [px, py, pz] of [
      [b.x, b.y, b.z],
      [b.x + b.w, b.y, b.z],
      [b.x, b.y + b.d, b.z],
      [b.x + b.w, b.y + b.d, b.z],
      [b.x, b.y, b.z + b.h],
      [b.x + b.w, b.y + b.d, b.z + b.h],
    ]) {
      const [sx, sy] = iso(px, py, pz, scale);
      minX = Math.min(minX, sx);
      maxX = Math.max(maxX, sx);
      minY = Math.min(minY, sy);
      maxY = Math.max(maxY, sy);
    }
  }
  const vb = `${minX - pad} ${minY - pad} ${maxX - minX + pad * 2} ${maxY - minY + pad * 2}`;
  return (
    <svg
      viewBox={vb}
      className={className}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      style={{ overflow: "visible" }}
    >
      {underlay}
      {(sort ? sortBoxes(boxes) : boxes).map((box, i) =>
        lift ? (
          <g
            key={i}
            className={LIFT}
            style={
              {
                "--lift": `${-(box.tone === "accent" ? 0.45 : 0.18) * scale}px`,
                transitionDelay: `${i * 25}ms`,
              } as CSSProperties
            }
          >
            <IsoBox box={box} scale={scale} />
          </g>
        ) : (
          <IsoBox key={i} box={box} scale={scale} />
        ),
      )}
      {children}
    </svg>
  );
}
