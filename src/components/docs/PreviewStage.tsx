import { DemoRenderer } from "@/components/docs/DemoRenderer";
import { isTemplate, type ComponentDoc } from "@/lib/component-docs";
import { cn } from "@/lib/utils";

/** A demo filling its own page: the docs iframe and the full-page view. */
export function PreviewStage({
  component,
  className,
}: {
  component: ComponentDoc;
  className?: string;
}) {
  const template = isTemplate(component);

  return (
    <div
      className={cn(
        "bg-background component-preview relative flex min-h-screen w-full",
        template
          ? "items-start justify-start overflow-visible"
          : "items-center justify-center overflow-hidden",
        component.fullPreview
          ? "p-0"
          : cn("p-6 in-[.full-view]:py-24 sm:p-8", className),
      )}
    >
      {/* The empty scrollbar gutter would show as a strip beside the demo. */}
      {component.fullPreview && !template ? (
        <style>{"html { scrollbar-gutter: auto; }"}</style>
      ) : null}
      <DemoRenderer name={component.slug} />
    </div>
  );
}
