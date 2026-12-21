import FooterSettingsManager from "@/components/admin/FooterSettingsManager";
import { getAdminFooterSettings } from "@/server/footer-settings";

export const dynamic = "force-dynamic";

export default async function AdminFooterSettingsPage() {
  const settings = await getAdminFooterSettings();
  return <main className="mx-auto grid w-full max-w-6xl gap-4 pt-7">
    <header className="px-1"><p className="hud-muted text-[10px] font-bold tracking-[.2em]">PUBLIC SITE CONFIGURATION</p><h1 className="hud-display mt-2 text-xl sm:text-2xl">FOOTER SETTINGS</h1><p className="hud-muted mt-2 max-w-2xl text-sm">Manage the public footer, CTA, section links, social visibility, and copyright display.</p></header>
    <FooterSettingsManager {...settings} />
  </main>;
}
