import GuidePage from "@/components/docs/GuidePage";
import { getGuidePage } from "@/config/docs";
import { guideMetadata } from "@/lib/guide-metadata";

const page = getGuidePage("mcp");

export const metadata = guideMetadata(page);

export default function McpPage() {
  return <GuidePage slug="mcp" />;
}
