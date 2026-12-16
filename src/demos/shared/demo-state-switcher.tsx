"use client";

import { cn } from "@/lib/utils";

/** Docs-only control that puts a demo widget into each of its data states. */
export function DemoStateSwitcher<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (value: T) => void;
  options: readonly T[];
}) {
  return (
    <div
      role="radiogroup"
      aria-label="Preview state"
      className="border-border flex max-w-full gap-0.5 rounded-lg border p-0.5"
      onKeyDown={(event) => {
        const step = /^Arrow(Right|Down)$/.test(event.key)
          ? 1
          : /^Arrow(Left|Up)$/.test(event.key)
            ? -1
            : 0;
        if (!step) return;
        event.preventDefault();
        const next =
          (options.indexOf(value) + step + options.length) % options.length;
        onChange(options[next]);
        (event.currentTarget.children[next] as HTMLElement).focus();
      }}
    >
      {options.map((option) => (
        <button
          key={option}
          type="button"
          role="radio"
          aria-checked={option === value}
          tabIndex={option === value ? 0 : -1}
          onClick={() => onChange(option)}
          className={cn(
            "focus-visible:outline-ring rounded-md px-2.5 py-1 text-xs font-medium capitalize transition-[background-color,color] duration-150 outline-none focus-visible:outline-2 focus-visible:outline-solid",
            option === value
              ? "bg-muted text-foreground"
              : "text-muted-foreground",
          )}
        >
          {option}
        </button>
      ))}
    </div>
  );
}
