import AssetManager from "@/components/admin/AssetManager";
import { DashboardShell } from "@/components/admin/AdminHUD";
import { requireAdmin } from "@/server/admin";

export const dynamic = "force-dynamic";

export default async function AdminAssetsPage() {
  const { email } = await requireAdmin();
  return (
    <DashboardShell email={email}><main className="mx-auto w-full max-w-6xl pt-7"><AssetManager email={email} /></main></DashboardShell>
  );
}
