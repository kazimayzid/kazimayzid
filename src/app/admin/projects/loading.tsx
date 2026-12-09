import { DashboardShell } from "@/components/admin/AdminHUD";

export default function LoadingAdminProjects() {
  return <DashboardShell email=""><main className="mx-auto w-full max-w-6xl pt-7" aria-busy="true" aria-label="Loading projects">
    <div className="hud-panel h-24 animate-pulse rounded-2xl" />
    <div className="hud-panel mt-6 h-20 animate-pulse rounded-2xl" />
    <div className="hud-panel mt-5 h-96 animate-pulse rounded-2xl" />
  </main></DashboardShell>;
}
