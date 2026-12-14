import { auth } from "@/lib/auth/server";

export default auth.middleware({
  loginUrl: "/admin/login",
  publicRoutes: ["/admin/login", "/admin/forgot-password", "/admin/reset-password"],
});

export const config = {
  matcher: ["/admin/:path*"],
};
