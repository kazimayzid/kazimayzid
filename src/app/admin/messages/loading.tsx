import { DashboardShell } from "@/components/admin/AdminHUD";

export default function LoadingAdminMessages() {
  return <DashboardShell email=""><main className="mx-auto w-full max-w-6xl pt-7" aria-busy="true" aria-label="Loading messages">
    <div className="hud-panel h-24 animate-pulse rounded-2xl" />
    <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">{Array.from({ length: 5 }, (_, index) => <div key={index} className="hud-panel h-28 animate-pulse rounded-2xl" />)}</div>
    <div className="hud-panel mt-6 h-20 animate-pulse rounded-2xl" />
    <div className="hud-panel mt-5 h-96 animate-pulse rounded-2xl" />
  </main></DashboardShell>;
}
