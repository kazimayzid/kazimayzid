import SetInitialPassword from "@/components/auth/SetInitialPassword";
import { AdminAuthLayout } from "@/components/admin/auth/AdminAuthLayout";

export const dynamic = "force-dynamic";
export const metadata = { title: "Set New Passcode | MAYZID.DEV", robots: { index: false, follow: false }, referrer: "no-referrer" as const };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string; error?: string; verify?: string }> }) {
  const params = await searchParams;
  return <AdminAuthLayout subtitle="Owner credential setup sequence initialized."><SetInitialPassword token={params.token} authError={params.error} verifyStep={params.verify === "1"} /></AdminAuthLayout>;
}
