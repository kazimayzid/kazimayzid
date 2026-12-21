import type { ReactNode } from "react";
import { DashboardShell } from "@/components/admin/AdminHUD";
import { getContactMessageOverview } from "@/server/contact-messages";
import { requireAdmin } from "@/server/admin";

export default async function AdminWorkspaceLayout({ children }: { children: ReactNode }) {
  const admin = await requireAdmin();
  const overview = await getContactMessageOverview().catch(() => null);
  return <DashboardShell email={admin.email} newMessageCount={overview?.newMessages}>{children}</DashboardShell>;
}
