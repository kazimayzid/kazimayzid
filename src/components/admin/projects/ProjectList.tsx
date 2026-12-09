import Link from "next/link";
import ProjectRowActions from "@/components/admin/projects/ProjectRowActions";
import type { ProjectListQuery } from "@/server/project-data";
import { listAdminProjects } from "@/server/project-data";

const statusStyle: Record<string, string> = {
  DRAFT: "hud-status-draft bg-amber-300/10 text-amber-100",
  PUBLISHED: "hud-status-published bg-emerald-300/10 text-emerald-100",
  ARCHIVED: "hud-status-archived bg-white/5 text-slate-200",
};

type Props = ProjectListQuery & { featuredFilter?: string };

export default async function ProjectList({ query, status, featured, featuredFilter, page = 1 }: Props) {
  const result = await listAdminProjects({ query, status, featured, page });
  const canReorder = !query && !status && featured === undefined;
  const hasFilters = Boolean(query || status || featured !== undefined);

  const pageHref = (pageNumber: number) => {
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (status) params.set("status", status);
    if (featuredFilter && featuredFilter !== "all") params.set("featured", featuredFilter);
    params.set("page", String(pageNumber));
    return `/admin/projects?${params.toString()}`;
  };

  return <section className="mt-5">
    {result.projects.length === 0 ? <div className="hud-panel rounded-2xl p-10 text-center">
      <h2 className="hud-display text-base">{hasFilters ? "NO MATCHING PROJECTS" : "NO PROJECTS YET"}</h2>
      <p className="hud-muted mt-3 text-sm">{hasFilters ? "Try a different search or filter." : "Create a draft, add its images, and publish when it is ready."}</p>
      {!hasFilters && <Link href="/admin/projects/new" className="hud-button mt-6">CREATE PROJECT</Link>}
    </div> : <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="hud-muted">{result.total} project{result.total === 1 ? "" : "s"} · Page {result.page} of {result.totalPages}</span>
        {hasFilters && <span className="hud-muted">Clear filters to reorder the complete list.</span>}
      </div>
      <div className="hud-panel hud-table-scroll hud-scrollbar overflow-x-auto rounded-2xl" role="region" aria-label="Project records. Scroll horizontally to view all columns." tabIndex={0}>
        <table className="min-w-[1120px] w-full border-collapse text-left text-sm">
          <thead className="hud-divider text-[10px] tracking-[.15em] text-cyan-100/80">
            <tr><th className="p-4">PROJECT</th><th className="p-4">STATUS</th><th className="p-4">FEATURED</th><th className="p-4">ORDER</th><th className="p-4">UPDATED</th><th className="p-4">ACTIONS</th></tr>
          </thead>
          <tbody className="hud-table-body">
            {result.projects.map((project, index) => <tr key={project.id}>
              <td className="hud-table-cell p-4"><div className="flex min-w-[300px] items-center gap-3">
                {project.coverUrl ? <img src={project.coverUrl} alt="" width={64} height={48} loading="lazy" className="h-12 w-16 rounded-lg border hud-border-subtle object-cover" /> : <div aria-hidden="true" className="grid h-12 w-16 place-items-center rounded-lg border hud-border-subtle bg-white/5 text-xs text-cyan-100/50">NO IMAGE</div>}
                <div className="min-w-0"><p className="font-semibold text-cyan-50">{project.title}</p><p className="hud-muted mt-1 text-xs">/{project.slug}</p></div>
              </div></td>
              <td className="hud-table-cell p-4"><span className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold tracking-wide ${statusStyle[project.status]}`}>{project.status}</span></td>
              <td className="hud-table-cell p-4">{project.featured ? "YES" : "NO"}</td>
              <td className="hud-table-cell p-4">{project.sortOrder}</td>
              <td className="hud-table-cell p-4 whitespace-nowrap">{new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(project.updatedAt))}</td>
              <td className="hud-table-cell p-4"><ProjectRowActions
                id={project.id}
                title={project.title}
                status={project.status}
                updatedAt={project.updatedAt}
                canReorder={canReorder}
                canMoveUp={canReorder && (result.page - 1) * result.pageSize + index > 0}
                canMoveDown={canReorder && (result.page - 1) * result.pageSize + index < result.total - 1}
              /></td>
            </tr>)}
          </tbody>
        </table>
      </div>
      {result.totalPages > 1 && <nav aria-label="Project pages" className="mt-4 flex items-center justify-end gap-3">
        <Link aria-disabled={result.page <= 1} className={`hud-button hud-button-secondary ${result.page <= 1 ? "pointer-events-none opacity-40" : ""}`} href={pageHref(result.page - 1)}>PREVIOUS</Link>
        <span className="hud-muted text-sm">{result.page} / {result.totalPages}</span>
        <Link aria-disabled={result.page >= result.totalPages} className={`hud-button hud-button-secondary ${result.page >= result.totalPages ? "pointer-events-none opacity-40" : ""}`} href={pageHref(result.page + 1)}>NEXT</Link>
      </nav>}
    </>}
  </section>;
}
