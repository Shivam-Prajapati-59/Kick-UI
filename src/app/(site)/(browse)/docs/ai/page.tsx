import GuidePage from "@/components/docs/GuidePage";
import { getGuidePage } from "@/config/docs";
import { guideMetadata } from "@/lib/guide-metadata";

const page = getGuidePage("ai");

export const metadata = guideMetadata(page);

export default function AiPage() {
  return <GuidePage slug="ai" />;
}
