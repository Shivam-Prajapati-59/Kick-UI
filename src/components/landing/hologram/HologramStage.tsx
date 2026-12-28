"use client";

import Image from "next/image";
import {
  memo,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from "react";
import { cn } from "@/lib/utils";
import {
  BackdropDesktop,
  BackdropPhone,
  BackdropTablet,
} from "./art/backdrop-art";
import { HoloLight, HoloRoom } from "./HoloLight";
import { SCENE } from "./art/scene";
import { CHAPTERS } from "./chapters";
import { ControlBoard } from "./ControlBoard";
import { SpeakerBox } from "./SpeakerBox";
import styles from "./hologram.module.css";

const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
const REDUCED = "(prefers-reduced-motion: reduce)";

const boxNames = ["board", "speaker", "camera", "film"] as const;
const scenes = [
  ["d", SCENE.desktop],
  ["t", SCENE.tablet],
  ["p", SCENE.phone],
] as const;

type StageStyle = CSSProperties & Record<`--${string}`, string>;

const STAGE_STYLE = (() => {
  const style = {} as StageStyle;
  for (const [prefix, scene] of scenes) {
    style[`--${prefix}-aspect`] = scene.aspect;
    for (const [name, value] of Object.entries(scene.light)) {
      style[`--${prefix}-${name}`] = `${value}%`;
    }
    style[`--${prefix}-from`] = `${scene.angles.from}deg`;
    style[`--${prefix}-span`] = `${scene.angles.span}deg`;
    for (const name of boxNames) {
      const box = scene[name];
      if (!box) continue;
      style[`--${prefix}-${name}-left`] = `${box.left}%`;
      style[`--${prefix}-${name}-top`] = `${box.top}%`;
      style[`--${prefix}-${name}-width`] = `${box.width}%`;
    }
  }
  return style;
})();

const subscribeReduced = (onChange: () => void) => {
  const query = window.matchMedia(REDUCED);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};
const reducedSnapshot = () => window.matchMedia(REDUCED).matches;
const reducedServerSnapshot = () => false;

const Backdrops = memo(function Backdrops() {
  return (
    <>
      <div className={cn(styles.layer, styles.onlyD)} aria-hidden="true">
        {BackdropDesktop}
      </div>
      <div className={cn(styles.layer, styles.onlyT)} aria-hidden="true">
        {BackdropTablet}
      </div>
      <div className={cn(styles.layer, styles.onlyP)} aria-hidden="true">
        {BackdropPhone}
      </div>
    </>
  );
});

const Camera = memo(function Camera() {
  return (
    <Image
      src="/hero/camera.0cfcf4ba.svg"
      alt=""
      width={1171}
      height={1240}
      unoptimized
      loading="eager"
      className={styles.camera}
    />
  );
});

export default function HologramStage({ className }: { className?: string }) {
  const stageRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const contentsRef = useRef<HTMLDivElement>(null);
  const blinkRef = useRef<Animation[]>([]);
  const seekPending = useRef(false);
  const pendingSeekRef = useRef<number | null>(null);

  const [power, setPower] = useState(true);
  const [soundOn, setSoundOn] = useState(false);
  const [chapter, setChapter] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [inView, setInView] = useState(false);
  const [tabVisible, setTabVisible] = useState(true);
  const [status, setStatus] = useState("");
  const reduced = useSyncExternalStore(
    subscribeReduced,
    reducedSnapshot,
    reducedServerSnapshot,
  );

  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        if (!entry) return;
        setInView(entry.isIntersecting && entry.intersectionRatio >= 0.25);
      },
      { threshold: 0.25 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const sync = () => setTabVisible(document.visibilityState === "visible");
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.volume = 0.6;
    video.muted = !soundOn;
    const shouldPlay = inView && tabVisible && power && (!reduced || soundOn);
    if (!shouldPlay) {
      video.pause();
      return;
    }
    let cancelled = false;
    video.play().catch(() => {
      if (cancelled || !soundOn) return;
      setSoundOn(false);
      setStatus("Film sound off");
      video.muted = true;
      if (!reduced) video.play().catch(() => {});
    });
    return () => {
      cancelled = true;
    };
  }, [inView, tabVisible, power, reduced, soundOn]);

  const handlePowerChange = (on: boolean) => {
    setPower(on);
    setStatus(on ? "Projector on" : "Projector off");
  };

  const handleSoundChange = (on: boolean) => {
    // Unmute inside the click, or browsers may refuse the sound.
    if (videoRef.current) videoRef.current.muted = !on;
    setSoundOn(on);
    setStatus(on ? "Film sound on" : "Film sound off");
  };

  const seek = (video: HTMLVideoElement, time: number) => {
    pendingSeekRef.current = null;
    // Already there: no seeked event will come.
    if (Math.abs(video.currentTime - time) < 0.01) seekPending.current = false;
    else video.currentTime = time;
  };

  const handleChapterSelect = (index: number) => {
    const video = videoRef.current;
    const part = CHAPTERS[index];
    if (!video || !part) return;

    if (!power) setPower(true);
    setChapter(index);
    setStatus(`Showing ${part.label}`);

    if (!reduced) {
      blinkRef.current.forEach((animation) => animation.cancel());
      const stage = stageRef.current;
      const paths = stage?.querySelectorAll("[data-signal]") ?? [];
      const blink = Array.from(paths, (path) =>
        path.animate(
          [
            { strokeDasharray: "0.14 1", strokeDashoffset: "0.14", opacity: 0 },
            { strokeDashoffset: "0.14", opacity: 1, offset: 0.15 },
            { strokeDashoffset: "-1", opacity: 1, offset: 0.85 },
            { strokeDashoffset: "-1", opacity: 0 },
          ],
          { duration: 280, easing: EASE_OUT },
        ),
      );
      // The beam dips with the film: both come from the same lamp.
      const opacity = [1, 0.45, 0.9, 0.6, 1];
      const translate = ["0px", "3px", "-3px", "3px", "0px"];
      const timing = { duration: 200, delay: 100, easing: EASE_OUT };
      const beam = stage?.querySelector("[data-beam]");
      if (beam) blink.push(beam.animate({ opacity }, timing));
      const film = contentsRef.current;
      if (film) blink.push(film.animate({ opacity, translate }, timing));
      blinkRef.current = blink;
    }

    seekPending.current = true;
    if (video.readyState >= video.HAVE_METADATA) {
      seek(video, part.start);
    } else {
      pendingSeekRef.current = part.start;
      if (video.networkState !== video.NETWORK_LOADING) video.load();
    }
  };

  const handleLoadedMetadata = () => {
    const video = videoRef.current;
    const target = pendingSeekRef.current;
    if (!video || target === null) return;
    seek(video, target);
  };

  const handleSeeked = () => {
    seekPending.current = false;
  };

  const handleTimeUpdate = () => {
    const video = videoRef.current;
    if (!video || seekPending.current) return;
    const time = video.currentTime;
    const next = CHAPTERS.findIndex(
      ({ start, end }) => time >= start && time < end,
    );
    setChapter(next);
  };

  return (
    <div
      ref={stageRef}
      className={cn(styles.stage, className)}
      style={STAGE_STYLE}
      data-power={power ? "on" : "off"}
      data-idle={inView && power ? "true" : "false"}
      data-in-view={inView}
    >
      <HoloRoom />
      <Backdrops />
      <Camera />
      <HoloLight />

      <div className={styles.board}>
        <ControlBoard
          power={power}
          chapter={chapter}
          onPowerChange={handlePowerChange}
          onChapterSelect={handleChapterSelect}
        />
      </div>

      <div className={styles.speaker}>
        <SpeakerBox
          soundOn={soundOn}
          playing={playing}
          onSoundChange={handleSoundChange}
        />
      </div>

      <div className={styles.film} aria-hidden={!power} inert={!power}>
        <div className={styles.tilt}>
          <div className={styles.unfold}>
            <div ref={contentsRef} className={styles.contents}>
              <span className={styles.halo} aria-hidden="true" />
              <video
                ref={videoRef}
                className={styles.video}
                src="/hero/film.01b0c6d7.mp4"
                poster={
                  reduced
                    ? "/hero/film-still.f952f4e3.webp"
                    : "/hero/film-poster.db15cd4b.webp"
                }
                muted
                loop
                playsInline
                preload="none"
                aria-label="Kick UI components in use"
                onTimeUpdate={handleTimeUpdate}
                onSeeked={handleSeeked}
                onLoadedMetadata={handleLoadedMetadata}
                onPlay={() => setPlaying(true)}
                onPause={() => setPlaying(false)}
              />
              <span className={styles.overlay} aria-hidden="true" />
            </div>
          </div>
        </div>
      </div>

      <span role="status" className={styles.srOnly}>
        {status}
      </span>
    </div>
  );
}
