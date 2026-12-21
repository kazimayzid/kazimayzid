import { requireAdmin } from "@/server/admin";
import { Activity, BookOpenText, BriefcaseBusiness, FileText, MessageSquare, UserRound, Wrench } from "lucide-react";
import { ArcReactor, GlassHUDCard } from "@/components/admin/AdminHUD";
import Link from "next/link";
import { getProjectSummary } from "@/server/project-data";
import { getContactMessageOverview } from "@/server/contact-messages";
import { getPublishedServiceCount } from "@/lib/services";
import { getVisibleSkillCount } from "@/server/skills";

const emptyModules = [
  { title: "Total Projects", icon: BriefcaseBusiness, description: "Project management is not available yet." },
  { title: "Active Services", icon: Wrench, description: "Published services shown on the public portfolio." },
  { title: "Technical Skills", icon: Activity, description: "Skill data is not connected yet." },
  { title: "Published Articles", icon: BookOpenText, description: "Publishing data is not connected yet." },
  { title: "New Messages", icon: MessageSquare, description: "Unread contact messages waiting in the inbox." },
  { title: "Active Resume", icon: FileText, description: "Resume status is not available yet." },
];

export default async function AdminDashboardPage() {
  const admin = await requireAdmin();
  const projectSummary = await getProjectSummary().catch(() => null);
  const messageSummary = await getContactMessageOverview().catch(() => null);
  const serviceCount = await getPublishedServiceCount().catch(() => null);
  const skillCount = await getVisibleSkillCount().catch(() => null);
  return (
      <main className="mx-auto max-w-6xl pt-7">
        <section className="hud-panel hud-dashboard-hero mb-7 flex flex-col items-start justify-between gap-5 p-5 sm:flex-row sm:items-center sm:p-7">
          <div><p className="hud-muted text-[10px] font-bold tracking-[.22em]">OPERATOR SESSION VERIFIED</p><h2 className="hud-display mt-3 text-xl sm:text-2xl">Welcome back, Operator.</h2><p className="hud-muted mt-2 text-base">Your personal development portfolio control center.</p><p className="mt-4 flex items-center gap-2 text-sm text-emerald-200"><span className="hud-live-dot" />Owner access confirmed</p></div>
          <div className="hidden sm:block"><ArcReactor /></div>
        </section>
        <div className="mb-3 flex items-center justify-between"><h2 className="hud-display text-xs">PORTFOLIO MODULES</h2><span className="hud-muted text-xs">Data availability</span></div>
          <div className="hud-card-grid">{emptyModules.map(({ title, icon: Icon, description }) => <GlassHUDCard key={title} className="hud-metric"><div className="flex items-start justify-between"><div><p className="hud-muted text-sm font-semibold">{title}</p>{title === "Total Projects" ? <p className="hud-display mt-4 text-sm text-cyan-100">{projectSummary ? projectSummary.total : "UNAVAILABLE"}</p> : title === "New Messages" ? <p className="hud-display mt-4 text-sm text-cyan-100">{messageSummary ? messageSummary.newMessages : "UNAVAILABLE"}</p> : title === "Active Services" ? <p className="hud-display mt-4 text-sm text-cyan-100">{serviceCount ?? "UNAVAILABLE"}</p> : title === "Technical Skills" ? <p className="hud-display mt-4 text-sm text-cyan-100">{skillCount ?? "UNAVAILABLE"}</p> : <p className="hud-display mt-4 text-xs text-amber-200">NOT CONNECTED</p>}</div><span className="hud-icon-frame grid h-9 w-9 place-items-center rounded-lg bg-cyan-300/5 text-cyan-200"><Icon size={17} /></span></div><p className="hud-muted mt-3 text-sm leading-snug">{title === "Total Projects" ? projectSummary ? `${projectSummary.published} published` : "Project data is unavailable." : title === "Active Services" ? serviceCount === null ? "Service data is unavailable." : description : title === "Technical Skills" ? skillCount === null ? "Skill data is unavailable." : "Admin-managed flow skills." : description}</p>{title === "Total Projects" && <Link href="/admin/projects" className="mt-3 inline-flex text-sm text-cyan-200 underline-offset-4 hover:underline">Manage projects →</Link>}{title === "Active Services" && <Link href="/admin/services" className="mt-3 inline-flex text-sm text-cyan-200 underline-offset-4 hover:underline">Manage services →</Link>}{title === "Technical Skills" && <Link href="/admin/skills" className="mt-3 inline-flex text-sm text-cyan-200 underline-offset-4 hover:underline">Manage skills →</Link>}{title === "New Messages" && <Link href="/admin/messages" className="mt-3 inline-flex text-sm text-cyan-200 underline-offset-4 hover:underline">Open inbox →</Link>}</GlassHUDCard>)}</div>
        <GlassHUDCard className="mt-5 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"><div className="flex items-center gap-3"><UserRound size={18} className="text-cyan-200" /><div><p className="text-sm font-semibold">Administrator identity</p><p className="hud-muted text-sm">{admin.email}</p></div></div><a className="hud-link text-sm text-cyan-200 underline-offset-4 hover:underline" href="/admin/assets">Open private media library →</a></GlassHUDCard>
      </main>
  );
}
