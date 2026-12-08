import SignInForm from "@/components/auth/SignInForm";
import { AdminAuthLayout } from "@/components/admin/auth/AdminAuthLayout";

export const metadata = { title: "Admin Login | MAYZID.DEV", robots: { index: false, follow: false } };

export default function AdminLoginPage() {
  return <AdminAuthLayout subtitle="Identity check required. Please sign in."><SignInForm /></AdminAuthLayout>;
}
