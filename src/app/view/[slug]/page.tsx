import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PreviewStage } from "@/components/docs/PreviewStage";
import { ViewBar } from "@/components/docs/ViewBar";
import {
  docHref,
  getAllComponentDocs,
  getComponentDoc,
} from "@/lib/component-docs";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return getAllComponentDocs().map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return {
    title: getComponentDoc((await params).slug)?.title,
    robots: { index: false, follow: false },
    alternates: { canonical: null },
  };
}

/** One component on a page of its own, with a floating bar back to its docs. */
export default async function ComponentViewPage({ params }: Props) {
  const component = getComponentDoc((await params).slug);
  if (!component) notFound();

  return (
    <>
      {/* Even padding keeps the demo centred and clear of the bar. */}
      <PreviewStage component={component} className="py-24 sm:py-24" />
      <ViewBar title={component.title} href={docHref(component)} />
    </>
  );
}
