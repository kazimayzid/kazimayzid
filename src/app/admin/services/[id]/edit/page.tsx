import { notFound } from "next/navigation";
import { DashboardShell } from "@/components/admin/AdminHUD";
import ServiceForm from "@/components/admin/services/ServiceForm";
import { getAdminService } from "@/lib/services";
import { requireAdmin } from "@/server/admin";

export const dynamic = "force-dynamic";

export default async function EditServicePage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  const { id } = await params;
  const service = await getAdminService(id);
  if (!service) notFound();
  return <DashboardShell email={admin.email}><main className="mx-auto w-full max-w-6xl pt-7">
    <div className="mb-5"><p className="hud-muted text-[10px] font-bold tracking-[.2em]">CONTENT MANAGEMENT</p><h2 className="hud-display mt-2 text-xl">EDIT SERVICE</h2></div>
    <ServiceForm service={service} />
  </main></DashboardShell>;
}
