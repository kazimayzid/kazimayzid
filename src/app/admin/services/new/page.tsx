import { DashboardShell } from "@/components/admin/AdminHUD";
import ServiceForm from "@/components/admin/services/ServiceForm";
import { requireAdmin } from "@/server/admin";

export const dynamic = "force-dynamic";

export default async function NewServicePage() {
  const admin = await requireAdmin();
  return <DashboardShell email={admin.email}><main className="mx-auto w-full max-w-6xl pt-7">
    <div className="mb-5"><p className="hud-muted text-[10px] font-bold tracking-[.2em]">CONTENT MANAGEMENT</p><h2 className="hud-display mt-2 text-xl">NEW SERVICE</h2></div>
    <ServiceForm service={null} />
  </main></DashboardShell>;
}
