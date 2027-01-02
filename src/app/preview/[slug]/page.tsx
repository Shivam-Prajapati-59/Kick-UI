import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PreviewStage } from "@/components/docs/PreviewStage";
import { PreviewThemeSync } from "@/components/docs/PreviewThemeSync";
import { getAllComponentDocs, getComponentDoc } from "@/lib/component-docs";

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

  return (
    <>
      <PreviewThemeSync />
      <PreviewStage component={component} />
    </>
  );
}
