import { AdminAuthLayout } from "@/components/admin/auth/AdminAuthLayout";
import ForgotPasswordForm from "@/components/auth/ForgotPasswordForm";

export const metadata = { title: "Password Recovery | MAYZID.DEV", robots: { index: false, follow: false } };

export default function ForgotPasswordPage() {
  return <AdminAuthLayout subtitle="Secure recovery sequence initialized."><ForgotPasswordForm /></AdminAuthLayout>;
}
