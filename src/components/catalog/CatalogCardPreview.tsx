import type { DemoName } from "@/generated/demo-map";
import { CatalogPreview } from "./CatalogPreview";
import { stillPreviewComponents } from "./stills";

export function CatalogCardPreview({
  slug,
  title,
}: {
  slug: string;
  title: string;
}) {
  const Still = stillPreviewComponents[slug as DemoName];

  return Still ? <Still /> : <CatalogPreview slug={slug} title={title} />;
}
