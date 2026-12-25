import GuidePage from "@/components/docs/GuidePage";
import { getGuidePage } from "@/config/docs";
import { guideMetadata } from "@/lib/guide-metadata";

const page = getGuidePage("introduction");

export const metadata = guideMetadata(page);

export default function IntroductionPage() {
  return <GuidePage slug="introduction" />;
}
