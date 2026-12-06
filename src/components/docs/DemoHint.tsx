import { ArrowUp } from "lucide-react";

/** Quiet caption under a demo telling visitors how to trigger the effect. */
export function DemoHint({ action }: { action: "click" | "hover" }) {
  return (
    <p className="text-muted-foreground flex items-center gap-1.5 text-sm select-none">
      <ArrowUp className="size-3.5" aria-hidden="true" />
      {action === "click" ? (
        "Click the button"
      ) : (
        <>
          {/* Touch screens can't hover, so ask for a tap there. */}
          <span className="[@media(hover:none)]:hidden">Hover the button</span>
          <span className="hidden [@media(hover:none)]:inline">
            Tap the button
          </span>
        </>
      )}
    </p>
  );
}
