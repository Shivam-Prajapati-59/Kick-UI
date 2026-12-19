import type { DemoName } from "@/generated/demo-map";
import { previewVideos } from "@/generated/preview-videos";
import { CatalogPreview } from "./CatalogPreview";
import { stillPreviewComponents } from "./stills";
import { VideoPreview } from "./VideoPreview";

export function CatalogCardPreview({
  slug,
  title,
}: {
  slug: string;
  title: string;
}) {
  const video = previewVideos[slug];
  if (video) return <VideoPreview slug={slug} title={title} video={video} />;

  const Still = stillPreviewComponents[slug as DemoName];

  return Still ? <Still /> : <CatalogPreview slug={slug} title={title} />;
}
