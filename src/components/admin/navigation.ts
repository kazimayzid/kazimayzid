import { Archive, BriefcaseBusiness, FileText, LayoutDashboard, MessageSquare, PanelsTopLeft, Settings, Sparkles, UserRound, Wrench, type LucideIcon } from "lucide-react";

export type AdminNavigationItem = {
  label: string;
  shortLabel: string;
  icon: LucideIcon;
  href: string;
  active: boolean;
};

export const adminNavigation: readonly AdminNavigationItem[] = [
  { label: "Overview", shortLabel: "DASH", icon: LayoutDashboard, href: "/admin/dashboard", active: true },
  { label: "Projects", shortLabel: "PROJECT", icon: BriefcaseBusiness, href: "/admin/projects", active: true },
  { label: "Services", shortLabel: "SERVICE", icon: Wrench, href: "/admin/services", active: true },
  { label: "Skills", shortLabel: "SKILLS", icon: Sparkles, href: "/admin/skills", active: true },
  { label: "Blog", shortLabel: "BLOG", icon: FileText, href: "", active: false },
  { label: "Resume", shortLabel: "RESUME", icon: Archive, href: "", active: false },
  { label: "Media Library", shortLabel: "ASSETS", icon: Archive, href: "/admin/assets", active: true },
  { label: "Messages", shortLabel: "INBOX", icon: MessageSquare, href: "/admin/messages", active: true },
  { label: "Profile Settings", shortLabel: "PROFILE", icon: UserRound, href: "", active: false },
  { label: "Hero & Social", shortLabel: "HERO", icon: Settings, href: "/admin/settings/hero", active: true },
  { label: "About Content", shortLabel: "ABOUT", icon: UserRound, href: "/admin/settings/about", active: true },
  { label: "Footer Settings", shortLabel: "FOOTER", icon: PanelsTopLeft, href: "/admin/settings/footer", active: true },
  { label: "System Settings", shortLabel: "SYSTEM", icon: Settings, href: "", active: false },
];

export function isAdminNavigationItemActive(href: string, pathname: string) {
  return pathname === href || (href === "/admin/projects" && pathname.startsWith("/admin/projects/")) ||
    (href === "/admin/messages" && pathname.startsWith("/admin/messages/")) ||
    (href === "/admin/services" && pathname.startsWith("/admin/services/")) ||
    (href === "/admin/skills" && pathname.startsWith("/admin/skills/")) ||
    (href === "/admin/settings/hero" && pathname.startsWith("/admin/settings/hero/")) ||
    (href === "/admin/settings/about" && pathname.startsWith("/admin/settings/about/")) ||
    (href === "/admin/settings/footer" && pathname.startsWith("/admin/settings/footer/"));
}
