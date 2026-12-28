import { type CSSProperties, memo } from "react";
import styles from "./light.module.css";

// Dust in the light: across the beam 0 to 1, up from the lens 0 to 1, size in px.
const DUST = [
  [
    [0.14, 0.72, 3],
    [0.3, 0.4, 2],
    [0.44, 0.86, 2],
    [0.52, 0.55, 3],
    [0.66, 0.3, 2],
    [0.78, 0.66, 4],
    [0.9, 0.84, 2],
  ],
  [
    [0.08, 0.88, 2],
    [0.24, 0.62, 4],
    [0.38, 0.24, 2],
    [0.48, 0.7, 2],
    [0.6, 0.8, 3],
    [0.72, 0.46, 2],
    [0.86, 0.58, 3],
  ],
];

function place([across, up, size]: number[]): CSSProperties {
  const axis = (axis: "x" | "y") =>
    `calc(var(--lens-${axis}) * ${1 - up} + var(--bl-${axis}) * ${(1 - across) * up} + var(--br-${axis}) * ${across * up})`;
  return { left: axis("x"), top: axis("y"), width: size, height: size };
}

/** The projector's light: glowing glass, turning rays that fade with distance, dust. */
export const HoloLight = memo(function HoloLight() {
  return (
    <div className={styles.light} aria-hidden="true">
      <div className={styles.cone} data-beam>
        <span className={styles.body} />
        <span className={styles.rays} />
        <span className={styles.rays} />
      </div>
      <span className={styles.bloom} />
      <span className={styles.glass} />
      {DUST.map((group, i) => (
        <span key={i} className={styles.dust}>
          {group.map((mote) => (
            <i key={mote.join()} style={place(mote)} />
          ))}
        </span>
      ))}
    </div>
  );
});

/** What the light does to the room: a glow around the screen and on the floor. */
export const HoloRoom = memo(function HoloRoom() {
  return (
    <div className={styles.room} aria-hidden="true">
      <span className={styles.air} />
      <span className={styles.dots} />
      <span className={styles.floor} />
    </div>
  );
});
