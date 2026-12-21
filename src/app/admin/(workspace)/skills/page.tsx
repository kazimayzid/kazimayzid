import SkillsSettingsManager from "@/components/admin/SkillsSettingsManager";
import { getAdminSkills } from "@/server/skills";

export const dynamic = "force-dynamic";

export default async function AdminSkillsPage() {
  const skills = await getAdminSkills();
  return <main className="mx-auto grid w-full max-w-6xl gap-4 pt-7">
    <header className="px-1"><p className="hud-muted text-[10px] font-bold tracking-[.2em]">PUBLIC SITE CONTENT</p><h1 className="hud-display mt-2 text-xl sm:text-2xl">SKILLS MANAGEMENT</h1><p className="hud-muted mt-2 max-w-2xl text-sm">Manage visible flow skills and their descriptions. Workflow groups and relationships follow the curated flow configuration.</p></header>
    <SkillsSettingsManager initial={skills} />
  </main>;
}
