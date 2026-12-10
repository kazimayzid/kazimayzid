import { DashboardShell } from "@/components/admin/AdminHUD";
import HeroSettingsManager from "@/components/admin/HeroSettingsManager";
import { requireAdmin } from "@/server/admin";
import { getAdminHeroSettings } from "@/server/hero-settings";
import { getCvMaxUploadBytes } from "@/server/hero-cv";

export const dynamic = "force-dynamic";

export default async function AdminHeroSettingsPage() {
  const admin = await requireAdmin();
  const settings = await getAdminHeroSettings();
  return <DashboardShell email={admin.email}>
    <main className="mx-auto grid w-full max-w-6xl gap-4 pt-7">
      <header className="px-1"><p className="hud-muted text-[10px] font-bold tracking-[.2em]">PUBLIC SITE CONFIGURATION</p><h1 className="hud-display mt-2 text-xl sm:text-2xl">HERO & SOCIAL SETTINGS</h1><p className="hud-muted mt-2 max-w-2xl text-sm">Manage the portfolio Hero actions, its current CV download, and visible profile links.</p></header>
      <HeroSettingsManager initial={settings} maxUploadBytes={getCvMaxUploadBytes()} />
    </main>
  </DashboardShell>;
}
