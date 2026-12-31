import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

// The site's own controls. `ui/button` stays stock shadcn; these carry the
// Kick UI look (tokens and utilities live in globals.css). Hover only shifts
// brightness; a press answers in 100ms with a slight shrink.
const kickButtonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap text-sm font-medium outline-none focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-4 focus-visible:outline-ring transition-[scale,filter,color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97] active:duration-100 disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none motion-reduce:active:scale-100 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        primary:
          "kick-primary rounded-(--kick-radius) text-primary-foreground hover:brightness-125 dark:hover:brightness-95",
        soft: "kick-soft text-foreground rounded-(--kick-radius) hover:brightness-[1.03] dark:hover:brightness-[1.18]",
      },
      size: {
        default: "h-9 px-4 has-[>svg]:px-3.5",
        sm: "h-8 gap-1.5 px-3 has-[>svg]:px-2.5",
        lg: "h-10 px-6 has-[>svg]:px-5",
        "icon-sm": "size-8",
        icon: "size-9",
      },
      bezel: {
        // Seated in a recessed ring; for one or two key controls only.
        true: "kick-bezel",
        false: "",
      },
    },
    defaultVariants: { variant: "primary", size: "default", bezel: false },
  },
);

function KickButton({
  className,
  variant,
  size,
  bezel,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof kickButtonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp
      data-slot="kick-button"
      className={cn(kickButtonVariants({ variant, size, bezel, className }))}
      {...props}
    />
  );
}

// A split or segmented control: one raised face, each segment carrying its own
// hover, focus and press. `bezel` seats the whole group in the recessed ring.
function KickButtonGroup({
  className,
  bezel = false,
  ...props
}: React.ComponentProps<"div"> & { bezel?: boolean }) {
  return (
    <div
      role="group"
      data-slot="kick-button-group"
      className={cn(
        "kick-soft inline-flex h-8 shrink-0 items-stretch rounded-(--kick-radius)",
        bezel && "kick-bezel",
        className,
      )}
      {...props}
    />
  );
}

// One segment of a group. Radius sits on the outer edges via first/last, so the
// corners stay concentric when the segment is wrapped (e.g. a menu trigger).
function KickButtonGroupItem({
  className,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp
      data-slot="kick-button-group-item"
      className={cn(
        "text-foreground hover:bg-foreground/5 focus-visible:outline-ring inline-flex items-center gap-1.5 px-3 text-sm font-medium transition-[scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] outline-none first:rounded-l-[calc(var(--kick-radius)-1px)] last:rounded-r-[calc(var(--kick-radius)-1px)] focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.97] motion-reduce:active:scale-100",
        className,
      )}
      {...props}
    />
  );
}

// Hairline seam between group segments, inset from the padding.
function KickButtonSeparator({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      data-slot="kick-button-separator"
      className={cn("bg-border mx-0.5 my-auto h-4 w-px shrink-0", className)}
    />
  );
}

export {
  KickButton,
  kickButtonVariants,
  KickButtonGroup,
  KickButtonGroupItem,
  KickButtonSeparator,
};
