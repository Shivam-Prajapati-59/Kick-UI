import type { CSSProperties, ReactNode } from "react";
import styles from "./controls.module.css";

export const INK = {
  stroke: "#0d0818",
  strokeWidth: 4.2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

const CAP = {
  idle: { top: "#b9b1d3", front: "#6f6690", side: "#574e78", shine: "#efeafb" },
  lit: { top: "#d6ff3d", front: "#93b51a", side: "#6f8a12", shine: "#f6ffcf" },
};

type KeyArt = Record<
  "clip" | "body" | "front" | "side" | "top" | "shine" | "foot",
  string
>;

/** A key that sinks into its panel and lights up while `active`. */
export function KeyCap({
  id,
  art: key,
  active,
  style,
  children,
}: {
  id: string;
  art: KeyArt;
  active: boolean;
  /** Set --down and --pressed when the panel does not face up. */
  style?: CSSProperties;
  children?: ReactNode;
}) {
  const clip = `holo-key-${id}`;
  const paint = (tone: keyof typeof CAP) => (
    <>
      <path d={key.front} fill={CAP[tone].front} />
      <path d={key.side} fill={CAP[tone].side} />
      <path d={key.top} fill={CAP[tone].top} />
    </>
  );
  return (
    <>
      <clipPath id={clip}>
        <path d={key.clip} />
      </clipPath>
      <g clipPath={`url(#${clip})`}>
        <g className={styles.cap} data-down={active} style={style}>
          <path d={key.body} fill={INK.stroke} />
          {paint("idle")}
          <g className={styles.lit} data-on={active}>
            {paint("lit")}
          </g>
          <path d={key.body} fill="none" {...INK} />
          <path d={key.top} fill="none" {...INK} />
          <path
            d={key.shine}
            fill="none"
            {...INK}
            stroke={CAP[active ? "lit" : "idle"].shine}
            strokeWidth={3}
          />
          {children}
        </g>
      </g>
      <path d={key.foot} fill="none" {...INK} />
    </>
  );
}
