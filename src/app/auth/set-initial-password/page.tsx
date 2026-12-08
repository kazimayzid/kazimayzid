import SetInitialPassword from "@/components/auth/SetInitialPassword";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

export default async function SetInitialPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; error?: string; verify?: string }>;
}) {
  const params = await searchParams;
  const query = new URLSearchParams();
  if (params.token) query.set("token", params.token);
  if (params.error) query.set("error", params.error);
  if (params.verify) query.set("verify", params.verify);
  redirect(`/admin/reset-password${query.size ? `?${query.toString()}` : ""}`);
}
