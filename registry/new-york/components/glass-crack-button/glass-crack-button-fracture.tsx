export type Pt = [number, number];
/** A point the glass fractures around; each seed owns one piece. */
export type Seed = { at: Pt; spin: number; tone: number };
/** Where a hit landed, how hard (`k`) and how far the damage spreads (`r`, px). */
export type Impact = { at: Pt; k: number; r: number };
/** One piece of glass. Cracked pieces shrink a little and shift, so the gaps
    between them are the cracks; nothing is drawn on top. */
export type Cell = {
  key: string;
  poly: Pt[];
  inner: Pt[];
  c: Pt;
  dx: number;
  dy: number;
  rotate: number;
  tone: number;
  cracked: boolean;
  /** Loose enough to shift visibly, so it needs its own copy of the glass. */
  moving: boolean;
  left: boolean;
};
/** The fault the glass fails along on the last hit, and the hinge each half
    pivots on (where the fault meets the bottom edge). */
export type Split = { at: Pt; dir: Pt; origin: string; share: number };

export const rand = (min: number, max: number) =>
  min + Math.random() * (max - min);

export const seed = (at: Pt): Seed => ({
  at,
  spin: rand(-1, 1),
  tone: rand(-0.09, 0.11),
});

/** Seeds around a point: a tight ring makes wedges meeting at the impact,
    a wider one makes the concentric breaks around them. */
export function ring([x, y]: Pt, r: number, n: number): Seed[] {
  const a0 = rand(0, Math.PI * 2);
  return Array.from({ length: n }, (_, i) => {
    const a = a0 + (i / n) * Math.PI * 2 + rand(-0.3, 0.3);
    const d = r * rand(0.75, 1.25);
    return seed([x + Math.cos(a) * d, y + Math.sin(a) * d]);
  });
}

/** Cut a convex polygon with the bisector of a-b, keeping the side nearer a. */
export function clipHalf(poly: Pt[], a: Pt, b: Pt): Pt[] {
  const nx = b[0] - a[0];
  const ny = b[1] - a[1];
  const mx = (a[0] + b[0]) / 2;
  const my = (a[1] + b[1]) / 2;
  const side = ([x, y]: Pt) => (x - mx) * nx + (y - my) * ny;
  const out: Pt[] = [];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length];
    const sp = side(p);
    const sq = side(q);
    if (sp <= 0) out.push(p);
    if ((sp < 0 && sq > 0) || (sp > 0 && sq < 0)) {
      const t = sp / (sp - sq);
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  });
  return out;
}

/** Break the glass into pieces (a Voronoi diagram of the seeds) and work out
    how far each piece has come loose from the hits around it. */
export function fracture(
  seeds: Seed[],
  impacts: Impact[],
  w: number,
  h: number,
  split: Split | null,
  gen: number,
): Cell[] {
  const P = 4;
  const box: Pt[] = [
    [-P, -P],
    [w + P, -P],
    [w + P, h + P],
    [-P, h + P],
  ];
  const cells: Cell[] = [];
  seeds.forEach((s, id) => {
    let poly = box;
    for (const o of seeds) {
      if (o !== s && poly.length > 2) poly = clipHalf(poly, s.at, o.at);
    }
    if (poly.length < 3) return;
    const c: Pt = [
      poly.reduce((sum, p) => sum + p[0], 0) / poly.length,
      poly.reduce((sum, p) => sum + p[1], 0) / poly.length,
    ];
    let damage = 0;
    let ox = 0;
    let oy = 0;
    for (const i of impacts) {
      const vx = c[0] - i.at[0];
      const vy = c[1] - i.at[1];
      const d = Math.hypot(vx, vy) || 1;
      const f = i.k * Math.exp(-d / i.r);
      damage += f;
      ox += (vx / d) * f;
      oy += (vy / d) * f;
    }
    // Closer to the hit: wider gaps, a bigger push outward, more tilt.
    const gap = Math.min(0.5 + damage * 0.45, 2);
    const push = Math.min(damage * 0.35, 1.4) / (Math.hypot(ox, oy) || 1);
    const inner = poly.map(([x, y]): Pt => {
      const vx = x - c[0];
      const vy = y - c[1];
      const k = Math.max(0, 1 - gap / (Math.hypot(vx, vy) || 1));
      return [c[0] + vx * k, c[1] + vy * k];
    });
    cells.push({
      key: `${gen}-${id}`,
      poly,
      inner,
      c,
      dx: ox * push,
      dy: oy * push,
      rotate: s.spin * Math.min(damage * 0.6, 2.2),
      tone: s.tone * Math.min(0.4 + damage * 0.4, 1.4),
      cracked: damage > 0.35,
      moving: damage > 0.9,
      left: split
        ? (c[0] - split.at[0]) * split.dir[1] -
            (c[1] - split.at[1]) * split.dir[0] <
          0
        : true,
    });
  });
  return cells;
}

/** A fault through the last impact, tilted at random, running edge to edge. */
export function makeSplit(at: Pt, w: number, h: number): Split {
  const tilt = rand(-0.45, 0.45);
  const slope = Math.tan(tilt);
  const hinge = at[0] + (h - at[1]) * slope;
  const mid = at[0] + (h / 2 - at[1]) * slope;
  return {
    at,
    dir: [Math.sin(tilt), Math.cos(tilt)],
    origin: `${hinge}px ${h}px`,
    share: Math.min(Math.max(mid / w, 0.05), 0.95),
  };
}

export const fmt = (n: number) => n.toFixed(1);
export const toPolygon = (pts: Pt[]) =>
  `polygon(${pts.map(([x, y]) => `${fmt(x)}px ${fmt(y)}px`).join(", ")})`;
/** Clip to a set of pieces at once; nothing left means nothing shows. */
export const toPath = (polys: Pt[][]) =>
  polys.length
    ? `path("${polys
        .map((p) => `M${p.map(([x, y]) => `${fmt(x)} ${fmt(y)}`).join("L")}Z`)
        .join(" ")}")`
    : "polygon(0 0, 0 0, 0 0)";
