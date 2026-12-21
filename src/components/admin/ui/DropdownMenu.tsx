"use client";

import { Menu } from "@base-ui/react/menu";
import { ChevronDown, MoreHorizontal } from "lucide-react";
import type { ReactNode } from "react";

export type DropdownMenuItem = {
  id: string;
  label: string;
  href?: string;
  onSelect?: () => void;
  icon?: ReactNode;
  disabled?: boolean;
  destructive?: boolean;
  separatorBefore?: boolean;
};

type Props = {
  label: string;
  items: readonly DropdownMenuItem[];
  iconOnly?: boolean;
  disabled?: boolean;
  busy?: boolean;
};

export default function DropdownMenu({ label, items, iconOnly = false, disabled = false, busy = false }: Props) {
  return <Menu.Root>
    <Menu.Trigger disabled={disabled} aria-busy={busy || undefined} className="hud-button inline-flex min-h-9 items-center justify-center gap-2 px-3 py-1 text-xs" aria-label={label}>
      {iconOnly ? <MoreHorizontal aria-hidden="true" size={18} /> : <>{label}<ChevronDown aria-hidden="true" size={14} /></>}
    </Menu.Trigger>
    <Menu.Portal>
      <Menu.Positioner sideOffset={6} align="end" className="z-[140] outline-none">
        <Menu.Popup className="admin-menu-popup hud-panel hud-surface-popup hud-scrollbar min-w-52 rounded-xl p-1.5 outline-none">
          <Menu.List className="grid gap-1">
            {items.map((item) => <div key={item.id}>
              {item.separatorBefore && <Menu.Separator className="hud-menu-separator my-1 h-px" />}
              {item.href
                ? <Menu.LinkItem href={item.href} className={`admin-menu-item ${item.destructive ? "admin-menu-item-destructive" : ""}`}>
                  {item.icon}<span>{item.label}</span>
                </Menu.LinkItem>
                : <Menu.Item disabled={item.disabled} onClick={item.onSelect} className={`admin-menu-item ${item.destructive ? "admin-menu-item-destructive" : ""}`}>
                  {item.icon}<span>{item.label}</span>
                </Menu.Item>}
            </div>)}
          </Menu.List>
        </Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  </Menu.Root>;
}
