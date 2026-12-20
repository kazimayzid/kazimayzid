import Link from "next/link";
import { DashboardShell } from "@/components/admin/AdminHUD";
import ServiceRowActions from "@/components/admin/services/ServiceRowActions";
import { requireAdmin } from "@/server/admin";
import { listAdminServices } from "@/lib/services";

export const dynamic = "force-dynamic";

export default async function AdminServicesPage() {
  const admin = await requireAdmin();
  const services = await listAdminServices();
  return <DashboardShell email={admin.email}>
    <main className="mx-auto w-full max-w-6xl pt-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="hud-muted text-[10px] font-bold tracking-[.2em]">CONTENT MANAGEMENT</p><h2 className="hud-display mt-2 text-xl">SERVICES</h2><p className="hud-muted mt-2 text-sm">Manage the services shown on your public portfolio.</p></div>
        <Link href="/admin/services/new" className="hud-button hud-button-primary">+ NEW SERVICE</Link>
      </div>
      {services.length === 0 ? <section className="hud-panel mt-6 rounded-2xl p-8 text-center">
        <h3 className="hud-display text-sm">NO SERVICES YET</h3>
        <p className="hud-muted mt-3 text-sm">Add service content here; published records appear on the public Services section.</p>
        <Link href="/admin/services/new" className="hud-button mt-5">CREATE SERVICE</Link>
      </section> : <div className="hud-panel hud-table-scroll hud-scrollbar mt-6 overflow-x-auto rounded-2xl" role="region" aria-label="Service records. Scroll horizontally to view all columns." tabIndex={0}>
        <table className="min-w-[850px] w-full border-collapse text-left text-sm">
          <thead className="hud-divider text-[10px] tracking-[.15em] text-cyan-100/80"><tr><th className="p-4">SERVICE</th><th className="p-4">TIER</th><th className="p-4">VISIBILITY</th><th className="p-4">ORDER</th><th className="p-4">UPDATED</th><th className="p-4">ACTIONS</th></tr></thead>
          <tbody className="hud-table-body">{services.map((service) => <tr key={service.id}>
            <td className="hud-table-cell p-4"><div className="min-w-48"><p className="font-semibold text-cyan-50">{service.title}</p><p className="hud-muted mt-1 text-xs">/{service.slug}</p></div></td>
            <td className="hud-table-cell p-4">{service.tier === "core" ? "CORE" : "SUPPORTING"}</td>
            <td className="hud-table-cell p-4"><span className={service.visible ? "text-emerald-200" : "text-amber-200"}>{service.status}</span></td>
            <td className="hud-table-cell p-4">{service.order}</td>
            <td className="hud-table-cell p-4 whitespace-nowrap">{new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(service.updatedAt))}</td>
            <td className="hud-table-cell p-4"><ServiceRowActions service={service} /></td>
          </tr>)}</tbody>
        </table>
      </div>}
    </main>
  </DashboardShell>;
}
