import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DemoRenderer } from "@/components/docs/DemoRenderer";
import { PreviewThemeSync } from "@/components/docs/PreviewThemeSync";
import { PreviewThemeToggle } from "@/components/docs/PreviewThemeToggle";
import {
  getAllComponentDocs,
  getComponentDoc,
  isTemplate,
} from "@/lib/component-docs";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  alternates: { canonical: null },
};

export const dynamicParams = false;

export function generateStaticParams() {
  return getAllComponentDocs().map(({ slug }) => ({ slug }));
}

export default async function ComponentPreviewPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const component = getComponentDoc(slug);
  if (!component) notFound();

  const template = isTemplate(component);

  return (
    <div
      className={cn(
        "bg-background component-preview relative flex min-h-screen w-full",
        template
          ? "items-start justify-start overflow-visible"
          : "items-center justify-center overflow-hidden",
        component.fullPreview ? "p-0" : "p-6 sm:p-8",
      )}
    >
      <PreviewThemeSync />
      {/* The empty scrollbar gutter would show as a strip beside the demo. */}
      {component.fullPreview && !template ? (
        <style>{"html { scrollbar-gutter: auto; }"}</style>
      ) : null}
      {template ? <PreviewThemeToggle /> : null}
      <DemoRenderer name={slug} />
    </div>
  );
}
