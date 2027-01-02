"use client";

import {
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { ChevronsUpDown, Pipette } from "lucide-react";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

/** Hue 0-360, the rest 0-1. HSV keeps the hue when a colour turns grey. */
interface Color {
  h: number;
  s: number;
  v: number;
  a: number;
}

type Format = "Hex" | "RGB" | "HSL";

const FORMATS: Format[] = ["Hex", "RGB", "HSL"];
const PRESETS = [
  "#3b82f6",
  "#f97316",
  "#8b5cf6",
  "#a855f7",
  "#ef4444",
  "#22c55e",
  "#eab308",
  "#ec4899",
  "#f59e0b",
  "#0ea5e9",
  "#14b8a6",
  "#84cc16",
  "#06b6d4",
  "#10b981",
  "#f43f5e",
  "#d946ef",
];
/** Space kept at each end of a track, so a thumb never leaves it. */
const INSET = 11;
const HUES = Array.from(
  { length: 7 },
  (_, index) =>
    `hsl(${index * 60} 100% 50%) calc(${INSET}px + (100% - ${INSET * 2}px) * ${index / 6})`,
).join(", ");
const GLIDE = { type: "spring", visualDuration: 0.25, bounce: 0 } as const;
const PRESS = { type: "spring", visualDuration: 0.15, bounce: 0 } as const;
const CHECKS =
  "repeating-conic-gradient(rgb(128 128 128 / 0.35) 0 25%, transparent 0 50%) 0 0 / 8px 8px";
const FIELD =
  "border-border bg-background text-foreground focus-visible:outline-ring h-9 rounded-full border text-[13px] font-medium tabular-nums outline-none focus-visible:outline-2 focus-visible:outline-solid";
const EASE = "ease-[cubic-bezier(0.23,1,0.32,1)]";

const clamp = (value: number, max = 1) => Math.min(Math.max(value, 0), max);

function toRgb({ h, s, v }: Color) {
  const channel = (n: number) => {
    const k = (n + h / 60) % 6;
    return Math.round(255 * (v - v * s * clamp(Math.min(k, 4 - k))));
  };
  return [channel(5), channel(3), channel(1)];
}

function fromRgb(r: number, g: number, b: number, a: number): Color {
  const max = Math.max(r, g, b);
  const range = max - Math.min(r, g, b);
  let h = 0;
  if (range > 0) {
    if (max === r) h = ((g - b) / range + 6) % 6;
    else if (max === g) h = (b - r) / range + 2;
    else h = (r - g) / range + 4;
  }
  return { h: h * 60, s: max === 0 ? 0 : range / max, v: max / 255, a };
}

const hexByte = (value: number) =>
  Math.round(value).toString(16).padStart(2, "0");

function toHex(color: Color) {
  const alpha = color.a < 1 ? hexByte(color.a * 255) : "";
  return `#${toRgb(color).map(hexByte).join("")}${alpha}`;
}

function parseHex(text: string): Color | null {
  let hex = text.trim().replace(/^#/, "");
  if (!/^([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(hex)) return null;
  if (hex.length < 6) hex = hex.replace(/./g, "$&$&");
  const [r, g, b, a = 255] = hex
    .match(/../g)!
    .map((byte) => Number.parseInt(byte, 16));
  return fromRgb(r, g, b, a / 255);
}

function toHsl({ h, s, v }: Color) {
  const l = v * (1 - s / 2);
  const edge = Math.min(l, 1 - l);
  const saturation = edge === 0 ? 0 : (v - l) / edge;
  return [h, saturation * 100, l * 100].map(Math.round);
}

function formatColor(color: Color, format: Format) {
  if (format === "RGB") return toRgb(color).join(", ");
  if (format === "HSL") {
    const [h, s, l] = toHsl(color);
    return `${h}, ${s}%, ${l}%`;
  }
  return toHex({ ...color, a: 1 }).toUpperCase();
}

/** Reads a typed colour; a pasted hex works in every format. */
function parseColor(text: string, format: Format, a: number): Color | null {
  const hex = parseHex(text);
  if (hex && (format === "Hex" || text.trim().startsWith("#")))
    return /^#?([\da-f]{4}|[\da-f]{8})$/i.test(text.trim())
      ? hex
      : { ...hex, a };
  const numbers = text.match(/-?\d+(\.\d+)?/g)?.map(Number);
  if (format === "Hex" || numbers?.length !== 3) return null;
  const [x, y, z] = numbers;
  if (format === "RGB")
    return fromRgb(clamp(x, 255), clamp(y, 255), clamp(z, 255), a);
  const s = clamp(y / 100);
  const l = clamp(z / 100);
  const v = l + s * Math.min(l, 1 - l);
  return { h: clamp(x, 360), s: v === 0 ? 0 : 2 * (1 - l / v), v, a };
}

/** Drag surface for the square and both sliders: 1:1 with the pointer. */
function Track({
  x,
  y,
  fill,
  onMove,
  onStep,
  onCommit,
  className,
  style,
  "aria-valuenow": now,
  ...aria
}: {
  /** Thumb position, 0-1. */
  x: number;
  /** Vertical thumb position, 0-1. Leave out for a slider. */
  y?: number;
  /** Colour inside the thumb. */
  fill: string;
  onMove: (x: number, y: number) => void;
  /** Keyboard step in percent of the track. */
  onStep: (x: number, y: number) => void;
  onCommit: () => void;
  className?: string;
  style?: CSSProperties;
  "aria-label": string;
  "aria-valuenow": number;
  "aria-valuemax": number;
  "aria-valuetext": string;
  "aria-roledescription"?: string;
}) {
  const [dragging, setDragging] = useState(false);
  // Drags and arrow keys place the thumb at once; everything else glides.
  const [direct, setDirect] = useState(false);
  const start = useRef<{ id: number; x: number; y: number } | null>(null);
  const stepped = useRef(false);

  const move = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const at = (position: number, size: number) =>
      clamp((position - INSET) / Math.max(1, size - INSET * 2));
    onMove(
      at(event.clientX - rect.left, rect.width),
      at(event.clientY - rect.top, rect.height),
    );
  };
  const end = () => {
    if (!start.current) return;
    start.current = null;
    setDragging(false);
    setDirect(false);
    onCommit();
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const size = event.shiftKey ? 10 : 1;
    const step = {
      ArrowLeft: [-size, 0],
      ArrowRight: [size, 0],
      ArrowUp: y === undefined ? [size, 0] : [0, -size],
      ArrowDown: y === undefined ? [-size, 0] : [0, size],
      Home: [-100, 0],
      End: [100, 0],
    }[event.key];
    if (!step) return;
    event.preventDefault();
    stepped.current = true;
    setDirect(true);
    onStep(step[0], step[1]);
  };

  return (
    <div
      {...aria}
      role="slider"
      aria-valuenow={now}
      tabIndex={0}
      aria-valuemin={0}
      className={cn(
        "focus-visible:outline-ring relative cursor-pointer touch-none outline-none select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid",
        className,
      )}
      style={style}
      onPointerDown={(event) => {
        // One finger at a time, so a second touch can't make the thumb jump.
        if (event.button !== 0 || start.current) return;
        start.current = {
          id: event.pointerId,
          x: event.clientX,
          y: event.clientY,
        };
        setDirect(false);
        event.currentTarget.setPointerCapture(event.pointerId);
        setDragging(true);
        move(event);
      }}
      onPointerMove={(event) => {
        const from = start.current;
        if (from?.id !== event.pointerId) return;
        if (!direct) {
          const moved = Math.hypot(
            event.clientX - from.x,
            event.clientY - from.y,
          );
          if (moved < 3) return;
          setDirect(true);
        }
        move(event);
      }}
      onLostPointerCapture={(event) => {
        if (start.current?.id === event.pointerId) end();
      }}
      onKeyDown={onKeyDown}
      onBlur={() => {
        // Arrow keys count as one pick, saved when the focus leaves.
        if (stepped.current) onCommit();
        stepped.current = false;
        setDirect(false);
      }}
    >
      <div
        className="pointer-events-none absolute"
        style={{ inset: y === undefined ? `50% ${INSET}px auto` : INSET }}
      >
        {/* As wide as the track, so a percentage moves it along the track. */}
        <motion.div
          className="h-full w-full"
          initial={false}
          animate={{ x: `${x * 100}%`, y: `${(y ?? 0) * 100}%` }}
          transition={direct ? { duration: 0 } : GLIDE}
        >
          <motion.span
            data-slot="thumb"
            className="absolute -top-2.5 -left-2.5 block h-5 w-5 rounded-full border-[3px] border-white shadow-[0_0_0_1px_rgb(0_0_0/0.12),0_1px_4px_rgb(0_0_0/0.3)]"
            initial={false}
            animate={{ scale: dragging ? 1.15 : 1 }}
            transition={PRESS}
            style={{ backgroundColor: fill }}
          />
        </motion.div>
      </div>
    </div>
  );
}

/** Text field that applies on Enter or blur and drops what it can't read. */
function Field({
  label,
  text,
  onSubmit,
  className,
}: {
  label: string;
  text: string;
  onSubmit: (text: string) => void;
  className?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const cancelled = useRef(false);
  return (
    <input
      aria-label={label}
      value={draft ?? text}
      spellCheck={false}
      autoComplete="off"
      onFocus={(event) => {
        cancelled.current = false;
        event.target.select();
      }}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => {
        if (draft !== null && !cancelled.current) onSubmit(draft);
        setDraft(null);
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
        if (event.key === "Escape" && draft !== null) {
          event.stopPropagation();
          cancelled.current = true;
          event.currentTarget.blur();
        }
      }}
      className={cn(
        FIELD,
        "min-w-0 px-2 text-center pointer-coarse:px-1 pointer-coarse:text-base",
        className,
      )}
    />
  );
}

function Picker<T extends string>({
  label,
  value,
  items,
  onValueChange,
  className,
}: {
  label: string;
  value: T;
  items: readonly T[];
  onValueChange: (value: T) => void;
  className?: string;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`${label}, ${value}`}
        className={cn(
          FIELD,
          "flex cursor-pointer items-center justify-between gap-1 pr-2.5 pl-3.5 transition-[scale] duration-150 active:scale-[0.97] motion-reduce:transition-none",
          EASE,
          className,
        )}
      >
        {value}
        <ChevronsUpDown className="text-muted-foreground h-3.5 w-3.5" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="w-(--radix-dropdown-menu-trigger-width) min-w-24"
      >
        <DropdownMenuRadioGroup
          value={value}
          onValueChange={(next) => onValueChange(next as T)}
        >
          {items.map((item) => (
            <DropdownMenuRadioItem
              key={item}
              value={item}
              className="aria-checked:bg-accent cursor-pointer text-[13px] aria-checked:font-medium"
            >
              {item}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

interface EyeDropperWindow {
  EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> };
}
const noSubscription = () => () => {};

export interface ColorPickerProps {
  /** Hex colour, with or without alpha: "#0b84ff" or "#0b84ff80". */
  value: string;
  /** Called with a hex colour on every change, also while dragging. */
  onValueChange: (value: string) => void;
  /** Ready colours shown under the fields. */
  presets?: string[];
  /** Extra classes for the panel. */
  className?: string;
}

export function ColorPicker({
  value,
  onValueChange,
  presets = PRESETS,
  className,
}: ColorPickerProps) {
  const [color, setColor] = useState<Color>(
    () => parseHex(value) ?? { h: 0, s: 0, v: 0, a: 1 },
  );
  const [seen, setSeen] = useState(value);
  const [format, setFormat] = useState<Format>("Hex");
  const [group, setGroup] = useState<"Presets" | "Last colors">("Presets");
  const [recent, setRecent] = useState<string[]>([]);
  const canPick = useSyncExternalStore(
    noSubscription,
    () => "EyeDropper" in window,
    () => false,
  );

  // Follow the value from outside, but keep the hue of our own greys.
  if (value !== seen) {
    setSeen(value);
    const next = parseHex(value);
    if (next && toHex(next) !== toHex(color)) setColor(next);
  }

  const hex = toHex(color);
  const solid = toHex({ ...color, a: 1 });
  const change = (next: Partial<Color>) => {
    const merged = { ...color, ...next };
    setColor(merged);
    const text = toHex(merged);
    if (text !== hex) onValueChange(text);
  };
  const remember = (text: string) =>
    setRecent((list) => [text, ...list.filter((c) => c !== text)].slice(0, 16));
  const choose = (next: Color) => {
    // Greys have no hue of their own, so keep the one on the slider.
    const kept = next.s === 0 || next.v === 0 ? { ...next, h: color.h } : next;
    change(kept);
    remember(toHex(kept));
  };
  const openEyeDropper = async () => {
    const { EyeDropper } = window as EyeDropperWindow;
    if (!EyeDropper) return;
    try {
      const picked = parseHex((await new EyeDropper().open()).sRGBHex);
      if (picked) choose({ ...picked, a: color.a });
    } catch {
      // The user pressed Escape.
    }
  };

  const percent = (part: number) => Math.round(part * 100);
  const swatches = group === "Presets" ? presets : recent;
  const commit = () => remember(hex);

  return (
    <MotionConfig reducedMotion="user">
      <div
        role="group"
        aria-label="Color picker"
        className={cn(
          "bg-popover text-popover-foreground border-border shadow-foreground/10 w-80 max-w-full rounded-[28px] border p-4 shadow-xl",
          className,
        )}
      >
        <Track
          x={color.s}
          y={1 - color.v}
          fill={solid}
          onMove={(s, y) => change({ s, v: 1 - y })}
          onStep={(s, y) =>
            change({
              s: clamp(color.s + s / 100),
              v: clamp(color.v - y / 100),
            })
          }
          onCommit={commit}
          aria-label="Saturation and brightness"
          aria-roledescription="2D slider"
          aria-valuenow={percent(color.s)}
          aria-valuemax={100}
          aria-valuetext={`Saturation ${percent(color.s)}%, brightness ${percent(color.v)}%`}
          className="h-40 cursor-crosshair rounded-2xl max-sm:h-24"
          style={{
            background: `linear-gradient(to top, #000 ${INSET}px, transparent calc(100% - ${INSET}px)), linear-gradient(to right, #fff ${INSET}px, hsl(${color.h} 100% 50%) calc(100% - ${INSET}px))`,
          }}
        />

        <div className="mt-4 flex items-center gap-3">
          {canPick ? (
            <button
              type="button"
              aria-label="Pick a color from the screen"
              title="Pick a color from the screen"
              onClick={openEyeDropper}
              className={cn(
                "text-muted-foreground hover:text-foreground hover:bg-muted focus-visible:outline-ring -ml-1 grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-full transition-[color,background-color,scale] duration-150 outline-none focus-visible:outline-2 focus-visible:outline-solid active:scale-[0.97] motion-reduce:transition-none",
                EASE,
              )}
            >
              <Pipette className="h-5 w-5" />
            </button>
          ) : null}
          <div className="flex min-w-0 flex-1 flex-col gap-3.5">
            <Track
              x={color.h / 360}
              fill={`hsl(${color.h} 100% 50%)`}
              onMove={(x) => change({ h: x * 360 })}
              onStep={(x) => change({ h: clamp(color.h + x * 3.6, 360) })}
              onCommit={commit}
              aria-label="Hue"
              aria-valuenow={Math.round(color.h)}
              aria-valuemax={360}
              aria-valuetext={`${Math.round(color.h)} degrees`}
              className="h-3 rounded-full before:absolute before:inset-x-0 before:-inset-y-1.5"
              style={{ background: `linear-gradient(to right, ${HUES})` }}
            />
            <Track
              x={color.a}
              fill={solid}
              onMove={(a) => change({ a: percent(a) / 100 })}
              onStep={(a) => change({ a: clamp(color.a + a / 100) })}
              onCommit={commit}
              aria-label="Opacity"
              aria-valuenow={percent(color.a)}
              aria-valuemax={100}
              aria-valuetext={`${percent(color.a)}%`}
              className="h-3 rounded-full before:absolute before:inset-x-0 before:-inset-y-1.5"
              style={{
                background: `linear-gradient(to right, transparent ${INSET}px, ${solid} calc(100% - ${INSET}px)), ${CHECKS}`,
              }}
            />
          </div>
        </div>

        {/* Phones keep the square and sliders, so what they colour stays in view. */}
        <div className="mt-4 flex gap-2 max-sm:hidden">
          <Picker
            label="Color format"
            value={format}
            items={FORMATS}
            onValueChange={setFormat}
            className="w-[84px] shrink-0"
          />
          <Field
            label={`${format} color`}
            text={formatColor(color, format)}
            onSubmit={(text) => {
              const next = parseColor(text, format, color.a);
              if (next) choose(next);
            }}
            className="flex-1"
          />
          <Field
            label="Opacity percent"
            text={`${percent(color.a)}%`}
            onSubmit={(text) => {
              const next = Number.parseFloat(text);
              if (Number.isFinite(next))
                choose({ ...color, a: clamp(Math.round(next) / 100) });
            }}
            className="w-[60px] shrink-0"
          />
        </div>

        <Picker
          label="Color set"
          value={group}
          items={["Presets", "Last colors"] as const}
          onValueChange={setGroup}
          className="mt-2.5 w-full max-sm:hidden"
        />

        <motion.div
          key={group}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={GLIDE}
          className="mt-3 grid min-h-18 grid-cols-8 max-sm:hidden"
        >
          <AnimatePresence initial={false}>
            {swatches.map((swatch) => (
              <motion.button
                key={`${group}-${swatch}`}
                layout={group === "Last colors" ? "position" : false}
                layoutDependency={recent}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={GLIDE}
                type="button"
                aria-label={swatch}
                title={swatch.toUpperCase()}
                aria-pressed={swatch.toLowerCase() === hex}
                onClick={() => {
                  const next = parseHex(swatch);
                  if (!next) return;
                  if (group === "Presets") choose(next);
                  else change(next);
                }}
                className="group/swatch grid h-9 cursor-pointer place-items-center outline-none"
              >
                <span
                  className={cn(
                    "group-focus-visible/swatch:outline-ring group-aria-pressed/swatch:outline-foreground/70 block h-5.5 w-5.5 rounded-[7px] inset-ring-[1.5px] inset-ring-black/15 outline-offset-2 transition-[scale] duration-150 group-hover/swatch:scale-110 group-focus-visible/swatch:outline-2 group-active/swatch:scale-95 group-aria-pressed/swatch:outline-2 motion-reduce:transition-none",
                    EASE,
                  )}
                  style={{
                    background: `linear-gradient(${swatch}, ${swatch}), ${CHECKS}`,
                  }}
                />
              </motion.button>
            ))}
          </AnimatePresence>
          {swatches.length === 0 ? (
            <p className="text-muted-foreground col-span-8 self-center text-center text-[13px]">
              Colors you pick show up here.
            </p>
          ) : null}
        </motion.div>
      </div>
    </MotionConfig>
  );
}
