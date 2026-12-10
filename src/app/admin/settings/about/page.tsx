import { DashboardShell } from "@/components/admin/AdminHUD";
import AboutSettingsManager from "@/components/admin/AboutSettingsManager";
import { requireAdmin } from "@/server/admin";
import { getAdminAboutContent } from "@/server/about-content";

export const dynamic = "force-dynamic";

export default async function AdminAboutSettingsPage() {
  const admin = await requireAdmin();
  const settings = await getAdminAboutContent();
  return <DashboardShell email={admin.email}>
    <main className="mx-auto grid w-full max-w-6xl gap-4 pt-7">
      <header className="px-1"><p className="hud-muted text-[10px] font-bold tracking-[.2em]">PUBLIC SITE CONFIGURATION</p><h1 className="hud-display mt-2 text-xl sm:text-2xl">ABOUT CONTENT</h1><p className="hud-muted mt-2 max-w-2xl text-sm">Manage the About section shown on the public portfolio.</p></header>
      <AboutSettingsManager {...settings} />
    </main>
  </DashboardShell>;
}
