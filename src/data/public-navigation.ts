import { BriefcaseBusiness, House, Mail, Sparkles, UserRound, Wrench, type LucideIcon } from "lucide-react";

export type PublicNavigationItem = {
  label: string;
  id: string;
  icon: LucideIcon;
  href: string;
};

export const publicNavigation: readonly PublicNavigationItem[] = [
  { label: "Home", id: "banner", href: "/", icon: House },
  { label: "About", id: "about", href: "/about", icon: UserRound },
  { label: "Skills", id: "skills", href: "/#skills", icon: Sparkles },
  { label: "Projects", id: "projects", href: "/projects", icon: BriefcaseBusiness },
  { label: "Services", id: "services", href: "/#services", icon: Wrench },
  { label: "Contact", id: "contact", href: "/#contact", icon: Mail },
];

// Stored footer settings may still refer to an older homepage section.
export function publicNavigationHref(href: string) {
  return publicNavigation.find(item => href === `/#${item.id}` || href === `#${item.id}`)?.href ?? href;
}

export function activePageId(pathname: string) {
  return publicNavigation.find(({ href }) => href !== "/" && !href.includes("#") &&
    (pathname === href || pathname.startsWith(href + "/")))?.id;
}
