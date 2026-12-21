import SkillsFlowPreview from "@/components/scroll/SkillsFlowPreview";
import { getPublicSkillFlow } from "@/server/skills";

export default async function SkillsSection() {
  const result = await getPublicSkillFlow();
  return <SkillsFlowPreview result={result} />;
}
