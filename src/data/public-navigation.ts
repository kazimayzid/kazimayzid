import { BriefcaseBusiness, House, Mail, Sparkles, UserRound, Wrench, type LucideIcon } from "lucide-react";

export type PublicNavigationItem = {
  label: string;
  id: string;
  icon: LucideIcon;
  href?: string;
};

export const publicNavigation: readonly PublicNavigationItem[] = [
  { label: "Home", id: "banner", icon: House },
  { label: "About", id: "about", icon: UserRound },
  { label: "Skills", id: "skills", icon: Sparkles },
  { label: "Projects", id: "projects", icon: BriefcaseBusiness },
  { label: "Services", id: "services", icon: Wrench },
  { label: "Contact", id: "contact", icon: Mail },
];
