"use client";

import { useId } from "react";
import {
  KIT_DEFAULTS,
  KIT_OPTIONS,
  type KitKey,
  type KitOption,
  type KitSettings,
} from "@/lib/wallet-kit";
import {
  brandColors,
  colorList,
  KIT_THEMES,
  type KitColors,
  type KitThemeName,
} from "@/lib/wallet-kit-colors";

type Update = (next: Partial<KitSettings>) => void;

/** A label with its control beside it, so every setting is one line. */
const row = "grid grid-cols-[5.25rem_minmax(0,1fr)] items-center gap-2";
const rowLabel = "text-[13px] font-medium";

/** Radios that look like one switch. */
export function Segments<T extends string>({
  name,
  options,
  value,
  onChange,
  spread = false,
}: {
  name: string;
  options: Record<T, string>;
  value: T;
  onChange: (value: T) => void;
  spread?: boolean;
}) {
  return (
    <div
      className={`kick-well grid rounded-(--kick-radius) p-[3px] ${spread ? "grid-flow-col" : "auto-cols-fr grid-flow-col"}`}
    >
      {(Object.entries(options) as [T, string][]).map(([key, label]) => (
        <label
          key={key}
          className={`relative ${spread ? "min-w-0 flex-1" : ""}`}
        >
          <input
            type="radio"
            name={name}
            className="peer sr-only"
            checked={value === key}
            onChange={() => onChange(key)}
          />
          <span
            className={`text-muted-foreground peer-checked:kick-key peer-checked:text-foreground peer-focus-visible:ring-ring flex h-8 cursor-pointer items-center justify-center rounded-[calc(var(--kick-radius)-4px)] text-center text-xs whitespace-nowrap peer-focus-visible:ring-2 pointer-coarse:h-10 ${spread ? "px-1.5" : "px-2"}`}
          >
            {label}
          </span>
        </label>
      ))}
    </div>
  );
}

function Slider({
  option,
  value,
  onChange,
}: {
  option: Extract<KitOption, { type: "slider" }>;
  value: number;
  onChange: (value: number) => void;
}) {
  const { label, min, max, step, unit = "" } = option;
  const at = `${((value - min) / (max - min)) * 100}%`;
  return (
    <div className="bg-foreground/[0.07] has-[:focus-visible]:ring-ring relative flex h-9 items-center justify-between overflow-hidden rounded-lg px-3 text-[13px] has-[:focus-visible]:ring-2 pointer-coarse:h-11">
      {/* No transition: the fill stays under the finger. */}
      <span
        aria-hidden="true"
        style={{ width: at }}
        className="bg-foreground/[0.12] border-foreground/50 absolute inset-y-0 left-0 border-r-2"
      />
      <span className="relative">{label}</span>
      <span className="relative tabular-nums">
        {value}
        {unit}
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        aria-valuetext={`${value}${unit}`}
        onChange={(event) => onChange(Number(event.target.value))}
        className="absolute inset-0 size-full cursor-ew-resize touch-pan-y opacity-0"
      />
    </div>
  );
}

function Switch({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="group flex h-9 cursor-pointer items-center justify-between gap-3 text-sm pointer-coarse:h-11">
      <span>{label}</span>
      <span className="bg-foreground/20 group-has-[:checked]:bg-primary relative h-5 w-9 shrink-0 rounded-full transition-colors motion-reduce:transition-none">
        <input
          role="switch"
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          className="peer sr-only"
        />
        <i className="peer-focus-visible:ring-ring absolute top-0.5 left-0.5 size-4 rounded-full bg-white transition-transform duration-150 ease-out peer-checked:translate-x-4 peer-focus-visible:ring-2 motion-reduce:transition-none" />
      </span>
    </label>
  );
}

function TextField({
  option,
  value,
  onChange,
}: {
  option: Extract<KitOption, { type: "text" }>;
  value: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  return (
    <div className={row}>
      <label htmlFor={id} className={rowLabel}>
        {option.label}
      </label>
      <input
        id={id}
        value={value}
        maxLength={option.max}
        autoComplete="off"
        onChange={(event) => onChange(event.target.value)}
        // An empty button or title is never useful.
        onBlur={() => value.trim() || onChange(option.value)}
        className="border-border focus-visible:ring-ring h-9 w-full rounded-lg border bg-transparent px-3 text-base outline-none focus-visible:ring-2 sm:text-sm pointer-coarse:h-11"
      />
    </div>
  );
}

/** The right control for one entry of `KIT_OPTIONS`. */
export function KitControl({
  name,
  settings,
  update,
}: {
  name: KitKey;
  settings: KitSettings;
  update: Update;
}) {
  const option: KitOption = KIT_OPTIONS[name];
  const value = settings[name];
  const set = (next: string | number | boolean) =>
    update({ [name]: next } as Partial<KitSettings>);
  if (option.type === "slider")
    return <Slider option={option} value={Number(value)} onChange={set} />;
  if (option.type === "switch")
    return (
      <Switch label={option.label} checked={Boolean(value)} onChange={set} />
    );
  if (option.type === "text")
    return <TextField option={option} value={String(value)} onChange={set} />;
  if (option.type === "multi") {
    const selected = String(value).split(",");
    return (
      <fieldset>
        <legend className={`${rowLabel} mb-1`}>{option.label}</legend>
        <div className="flex flex-wrap gap-2">
          {Object.entries(option.options).map(([key, label]) => {
            const checked = selected.includes(key);
            return (
              <label key={key} className="relative">
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={checked && selected.length === 1}
                  onChange={() =>
                    // In the order of the options, not of the clicks.
                    set(
                      Object.keys(option.options)
                        .filter((item) =>
                          item === key ? !checked : selected.includes(item),
                        )
                        .join(","),
                    )
                  }
                  className="peer sr-only"
                />
                <span className="border-border peer-checked:border-primary peer-checked:bg-primary/10 peer-focus-visible:ring-ring flex h-9 cursor-pointer items-center rounded-lg border px-3 text-[13px] peer-focus-visible:ring-2 pointer-coarse:h-11">
                  {label}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
    );
  }
  return (
    <fieldset>
      <legend className="sr-only">{option.label}</legend>
      <div className={row}>
        <span aria-hidden="true" className={rowLabel}>
          {option.label}
        </span>
        <Segments
          name={name}
          options={option.options}
          value={String(value)}
          onChange={set}
        />
      </div>
    </fieldset>
  );
}

const swatch = ({ glow, primary }: KitColors) =>
  [
    `radial-gradient(circle at calc(100% - 9px) calc(100% - 9px), ${primary} 3.5px, transparent 4px)`,
    `radial-gradient(70% 70% at 100% 0%, ${glow[0]}, transparent)`,
    `radial-gradient(70% 70% at 0% 40%, ${glow[1]}, transparent)`,
  ].join();

const dot =
  "h-8 w-8 cursor-pointer appearance-none rounded-full border-0 bg-transparent p-0 outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-10 [&::-moz-color-swatch]:rounded-full [&::-moz-color-swatch]:border [&::-webkit-color-swatch]:rounded-full [&::-webkit-color-swatch]:border [&::-webkit-color-swatch-wrapper]:p-0";

const DOTS = ["Top", "Left", "Bottom", "Button", "Accent"];

/** Ready palettes, the five colors, and one color that makes a palette. */
export function KitColorControls({
  colors,
  current,
  update,
}: {
  colors: KitColors;
  current?: KitThemeName;
  update: Update;
}) {
  const list = colorList(colors);
  const setColor = (index: number, color: string) => {
    const [top, left, bottom, primary, accent] = list.map((old, at) =>
      at === index ? color : old,
    );
    update({ colors: { glow: [top, left, bottom], primary, accent } });
  };
  return (
    <fieldset>
      <legend className="sr-only">Colors</legend>
      <p
        aria-hidden="true"
        className={`${rowLabel} mb-1.5 flex justify-between`}
      >
        Colors
        <span className="text-muted-foreground font-normal capitalize">
          {current ?? "Custom"}
        </span>
      </p>
      <div className="grid grid-cols-8 gap-2">
        {(Object.keys(KIT_THEMES) as KitThemeName[]).map((name) => (
          <label key={name} title={name}>
            <input
              type="radio"
              name="colors"
              className="peer sr-only"
              checked={current === name}
              onChange={() => update({ colors: KIT_THEMES[name] })}
            />
            <span
              style={{
                backgroundImage: swatch(KIT_THEMES[name]),
                backgroundColor: KIT_THEMES[name].glow[2],
              }}
              className="border-border peer-checked:ring-primary peer-checked:ring-offset-card peer-focus-visible:ring-ring block h-8 cursor-pointer rounded-lg border peer-checked:ring-2 peer-checked:ring-offset-2 peer-focus-visible:ring-2"
            />
            <span className="sr-only">{name}</span>
          </label>
        ))}
      </div>
      <div className="mt-3 flex justify-between gap-1 sm:max-xl:justify-start sm:max-xl:gap-8">
        {DOTS.map((caption, index) => (
          <label
            key={caption}
            className="flex min-w-0 flex-col items-center gap-1 text-[11px]"
          >
            <input
              type="color"
              aria-label={`${caption} ${index < 3 ? "glow " : ""}color`}
              value={list[index]}
              onChange={(event) => setColor(index, event.target.value)}
              className={dot}
            />
            {caption}
          </label>
        ))}
      </div>
      <label className="border-border mt-3 flex cursor-pointer items-center justify-between gap-3 rounded-lg border py-1 pr-1.5 pl-3 text-[13px]">
        <span>Palette from your brand color</span>
        <input
          type="color"
          value={colors.primary}
          onChange={(event) =>
            update({ colors: brandColors(event.target.value) })
          }
          className={dot}
        />
      </label>
    </fieldset>
  );
}

export const isDefault = (settings: KitSettings) =>
  JSON.stringify(settings) === JSON.stringify(KIT_DEFAULTS);
