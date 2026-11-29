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
          "kick-primary rounded-(--kick-radius) text-white hover:brightness-[1.07]",
        soft: "kick-soft text-foreground rounded-(--kick-radius) hover:brightness-[1.03] dark:hover:brightness-[1.18]",
      },
      size: {
        default: "h-9 px-4 has-[>svg]:px-3.5",
        sm: "h-8 gap-1.5 px-3 has-[>svg]:px-2.5",
        lg: "h-10 px-6 has-[>svg]:px-5",
        "icon-sm": "size-8",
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

export { KickButton, kickButtonVariants };
