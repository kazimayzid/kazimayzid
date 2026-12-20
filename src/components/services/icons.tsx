import {
  Blocks,
  BriefcaseBusiness,
  Code2,
  Database,
  Layers3,
  Palette,
  Rocket,
  Search,
  Server,
  ShieldCheck,
  Smartphone,
  Workflow,
  Wrench,
  type LucideIcon,
} from "lucide-react";

const serviceIcons: Readonly<Record<string, LucideIcon>> = {
  blocks: Blocks,
  briefcase: BriefcaseBusiness,
  code: Code2,
  database: Database,
  layers: Layers3,
  palette: Palette,
  rocket: Rocket,
  search: Search,
  server: Server,
  security: ShieldCheck,
  smartphone: Smartphone,
  workflow: Workflow,
  wrench: Wrench,
};

export function getServiceIcon(icon: string): LucideIcon {
  return serviceIcons[icon.trim().toLowerCase()] ?? Layers3;
}

export const serviceIconOptions = Object.keys(serviceIcons);
