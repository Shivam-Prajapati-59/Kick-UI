"use client";

import Image from "next/image";
import type { CSSProperties } from "react";
import {
  CABLE,
  FRONT,
  LEVEL_BARS,
  SOUND_KEY,
  SOUND_KEY_BOX as KEY_BOX,
  SPEAKER_VIEWBOX,
} from "./art/speaker-art";
import { Control, hitArea } from "./Control";
import { INK, KeyCap } from "./KeyCap";
import styles from "./controls.module.css";

// The key faces the viewer, so it sinks up and to the left.
const SINK = {
  "--down": "-4px, -4.6px",
  "--pressed": "-6px, -7px",
} as CSSProperties;

const grow = (by: number) => ({
  x: KEY_BOX.x - by,
  y: KEY_BOX.y - by,
  width: KEY_BOX.width + by * 2,
  height: KEY_BOX.height + by * 2,
});
const KEY_AREA = {
  ...hitArea(SPEAKER_VIEWBOX, grow(6), grow(50)),
  // On the empty base, so the tag covers neither the bars nor the name.
  "--tag-top": "calc(88.5% + 17px)",
} as CSSProperties;

// Lowest scale and half-cycle in ms per bar, so no two bars move in step.
const BOUNCE = [
  [0.45, 520],
  [0.3, 610],
  [0.35, 470],
  [0.5, 730],
  [0.4, 560],
  [0.3, 680],
  [0.45, 430],
  [0.35, 640],
  [0.5, 500],
  [0.4, 760],
];

export function SpeakerBox({
  soundOn,
  playing,
  onSoundChange,
}: {
  soundOn: boolean;
  playing: boolean;
  onSoundChange: (on: boolean) => void;
}) {
  return (
    <div className={styles.root}>
      <Image
        src="/hero/speaker.c6f43c63.svg"
        alt=""
        width={493}
        height={695}
        unoptimized
        loading="eager"
        data-holo-base
        className="h-auto w-full"
      />
      <svg viewBox={SPEAKER_VIEWBOX} className={styles.art} aria-hidden="true">
        {CABLE}
      </svg>
      <Control
        area={KEY_AREA}
        viewBox={SPEAKER_VIEWBOX}
        tag={soundOn ? "Sound on" : "Sound off"}
        role="switch"
        aria-checked={soundOn}
        aria-label="Film sound"
        onClick={() => onSoundChange(!soundOn)}
      >
        <g transform={FRONT}>
          <g data-live={soundOn && playing} className={styles.bars}>
            {LEVEL_BARS.map(([x, height], i) => (
              <rect
                key={x}
                x={x}
                y={108 - height}
                width={9}
                height={height}
                fill="#0d0818"
                style={
                  {
                    "--low": BOUNCE[i][0],
                    animationDuration: `${BOUNCE[i][1]}ms`,
                  } as CSSProperties
                }
              />
            ))}
          </g>
          <KeyCap id="sound" art={SOUND_KEY} active={soundOn} style={SINK}>
            <path d="M55 192h10l14-11v36l-14-11h-10z" fill="#0d0818" {...INK} />
            <path
              d={soundOn ? "M91 189q7 10 0 20" : "M90 193l11 12M101 193l-11 12"}
              fill="none"
              {...INK}
            />
          </KeyCap>
          <path d={SOUND_KEY.body} className={styles.ring} />
        </g>
      </Control>
    </div>
  );
}
