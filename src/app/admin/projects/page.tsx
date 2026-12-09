import Link from "next/link";
import { DashboardShell } from "@/components/admin/AdminHUD";
import AdminSelect from "@/components/admin/ui/AdminSelect";
import ProjectList from "@/components/admin/projects/ProjectList";
import { parseProjectStatus } from "@/server/project-data";
import { requireAdmin } from "@/server/admin";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminProjectsPage({ searchParams }: { searchParams: SearchParams }) {
  const admin = await requireAdmin();
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const statusText = typeof params.status === "string" ? params.status : null;
  const status = parseProjectStatus(statusText);
  const featuredFilter = typeof params.featured === "string" ? params.featured : "all";
  const featured = featuredFilter === "true" ? true : featuredFilter === "false" ? false : undefined;
  const pageValue = typeof params.page === "string" && /^\d+$/.test(params.page) ? Math.max(1, Number(params.page)) : 1;

  return <DashboardShell email={admin.email}><main className="mx-auto w-full max-w-6xl pt-7">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div><p className="hud-muted text-[10px] font-bold tracking-[.2em]">CONTENT MANAGEMENT</p><h2 className="hud-display mt-2 text-xl">PROJECTS</h2><p className="hud-muted mt-2 text-sm">Manage the projects shown in your public portfolio.</p></div>
      <Link href="/admin/projects/new" className="hud-button hud-button-primary">+ NEW PROJECT</Link>
    </div>
    <form action="/admin/projects" method="get" className="hud-panel mt-6 grid gap-3 rounded-2xl p-4 md:grid-cols-[minmax(220px,1fr)_180px_160px_auto] md:items-end">
      <label className="block text-xs text-cyan-50">Search title
        <input className="hud-input mt-2" name="q" type="search" maxLength={100} defaultValue={query} placeholder="Search projects" />
      </label>
      <AdminSelect name="status" label="Publication" defaultValue={status ?? "all"} options={[
        { value: "all", label: "All statuses" }, { value: "DRAFT", label: "Draft" },
        { value: "PUBLISHED", label: "Published" }, { value: "ARCHIVED", label: "Archived" },
      ]} />
      <AdminSelect name="featured" label="Featured" defaultValue={featuredFilter} options={[
        { value: "all", label: "All projects" }, { value: "true", label: "Featured" }, { value: "false", label: "Not featured" },
      ]} />
      <button className="hud-button hud-button-secondary" type="submit">FILTER</button>
    </form>
    <ProjectList query={query || undefined} status={status} featured={featured} featuredFilter={featuredFilter} page={pageValue} />
  </main></DashboardShell>;
}
