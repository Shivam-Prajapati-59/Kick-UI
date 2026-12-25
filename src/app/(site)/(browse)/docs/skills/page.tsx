import GuidePage from "@/components/docs/GuidePage";
import { getGuidePage } from "@/config/docs";
import { guideMetadata } from "@/lib/guide-metadata";

const page = getGuidePage("skills");

export const metadata = guideMetadata(page);

export default function SkillsPage() {
  return <GuidePage slug="skills" />;
}
