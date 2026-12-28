"use client";

import Image from "next/image";
import {
  BOARD_VIEWBOX,
  KEYS,
  ROCKER_HIT,
  ROCKER_OFF,
  ROCKER_ON,
  SCREEN_OFF,
  SCREEN_ON,
  WIRE_START,
} from "./art/board-art";
import { CHAPTERS } from "./chapters";
import { Control, hitArea } from "./Control";
import { KeyCap } from "./KeyCap";
import styles from "./controls.module.css";

const parse = (hit: string) =>
  hit.split("L").map((point) => point.split(" ").map(Number));

function bounds(points: number[][]) {
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}

// On touch the four keys share one row of 100 by 150 boxes that never overlap.
const KEY_AREAS = KEYS.map(({ hit }, i) => {
  const points = parse(hit);
  const box = bounds(points);
  const middle = box.y + box.height / 2;
  const touch = { x: 518 + i * 100, y: middle - 75, width: 100, height: 150 };
  return hitArea(BOARD_VIEWBOX, box, touch, points);
});

const ROCKER_AREA = (() => {
  const points = parse(ROCKER_HIT);
  const box = bounds(points);
  const touch = { ...box, y: box.y - 20, height: box.height + 32 };
  return hitArea(BOARD_VIEWBOX, box, touch, points);
})();

export function ControlBoard({
  power,
  chapter,
  onPowerChange,
  onChapterSelect,
}: {
  power: boolean;
  chapter: number;
  onPowerChange: (on: boolean) => void;
  onChapterSelect: (index: number) => void;
}) {
  return (
    <div className={styles.root}>
      <Image
        src="/hero/board.2996bb2f.svg"
        alt=""
        width={651}
        height={464}
        unoptimized
        loading="eager"
        data-holo-base
        className="h-auto w-full"
      />
      <svg viewBox={BOARD_VIEWBOX} className={styles.art} aria-hidden="true">
        {SCREEN_OFF}
        <g className={styles.lit} data-on={power}>
          {SCREEN_ON}
        </g>
        {WIRE_START}
      </svg>
      <Control
        area={ROCKER_AREA}
        viewBox={BOARD_VIEWBOX}
        tag={power ? "On" : "Off"}
        role="switch"
        aria-checked={power}
        aria-label="Projector"
        onClick={() => onPowerChange(!power)}
      >
        <g className={styles.cap}>{power ? ROCKER_ON : ROCKER_OFF}</g>
        <path d={`M${ROCKER_HIT}Z`} className={styles.ring} />
      </Control>
      <div role="group" aria-label="Film parts">
        {CHAPTERS.map(({ label }, i) => {
          const active = power && chapter === i;
          return (
            <Control
              key={label}
              area={KEY_AREAS[i]}
              viewBox={BOARD_VIEWBOX}
              tag={label}
              aria-pressed={active}
              aria-label={`Show ${label} in the film`}
              onClick={() => onChapterSelect(i)}
            >
              <KeyCap id={label} art={KEYS[i]} active={active} />
              <path d={`M${KEYS[i].hit}Z`} className={styles.ring} />
            </Control>
          );
        })}
      </div>
    </div>
  );
}
