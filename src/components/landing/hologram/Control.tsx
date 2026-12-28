import type { ComponentProps, CSSProperties, ReactNode } from "react";
import styles from "./controls.module.css";

type Box = { x: number; y: number; width: number; height: number };

const percent = (value: number, total: number) =>
  `${((value / total) * 100).toFixed(3)}%`;

/**
 * Turns a box in viewBox units into CSS variables. `touch` is the larger box
 * used on touch screens, `points` cuts the mouse area to the drawn shape.
 */
export function hitArea(
  viewBox: string,
  box: Box,
  touch: Box,
  points?: number[][],
) {
  const [x, y, width, height] = viewBox.split(" ").map(Number);
  const place = (name: string, area: Box) => ({
    [`--${name}-left`]: percent(area.x - x, width),
    [`--${name}-top`]: percent(area.y - y, height),
    [`--${name}-width`]: percent(area.width, width),
    [`--${name}-height`]: percent(area.height, height),
  });
  return {
    ...place("hit", box),
    ...place("touch", touch),
    ...(points && {
      "--hit-clip": `polygon(${points
        .map(
          ([px, py]) =>
            `${percent(px - box.x, box.width)} ${percent(py - box.y, box.height)}`,
        )
        .join(",")})`,
    }),
  } as CSSProperties;
}

/** A real button over a drawn part. Press, focus and name tag are plain CSS. */
export function Control({
  area,
  viewBox,
  tag,
  children,
  ...props
}: Omit<ComponentProps<"button">, "children"> & {
  area: CSSProperties;
  viewBox: string;
  tag: string;
  children: ReactNode;
}) {
  return (
    <div className={styles.control} style={area}>
      <button type="button" className={styles.hit} {...props} />
      <svg viewBox={viewBox} className={styles.art} aria-hidden="true">
        {children}
      </svg>
      <span className={styles.tag} aria-hidden="true">
        {tag}
      </span>
    </div>
  );
}
