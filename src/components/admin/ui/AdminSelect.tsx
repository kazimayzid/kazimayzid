"use client";

import { Select } from "@base-ui/react/select";
import { Check, ChevronDown } from "lucide-react";
import type { ReactNode } from "react";

export type AdminSelectOption = {
  value: string;
  label: string;
  disabled?: boolean;
};

type Props = {
  label: string;
  options: readonly AdminSelectOption[];
  name?: string;
  value?: string | null;
  defaultValue?: string | null;
  onValueChange?: (value: string | null) => void;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  placeholder?: ReactNode;
};

export default function AdminSelect({
  label,
  options,
  name,
  value,
  defaultValue,
  onValueChange,
  required,
  disabled,
  className = "",
  placeholder,
}: Props) {
  return <div className={`grid gap-2 ${className}`}>
    <Select.Root
      name={name}
      value={value}
      defaultValue={defaultValue}
      onValueChange={(nextValue) => onValueChange?.(typeof nextValue === "string" ? nextValue : null)}
      required={required}
      disabled={disabled}
    >
      <Select.Label className="text-xs text-cyan-50">{label}</Select.Label>
      <Select.Trigger className="hud-input flex min-h-11 w-full items-center justify-between gap-3 px-3 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-cyan-200/70 disabled:cursor-not-allowed disabled:opacity-50">
        <Select.Value placeholder={placeholder} />
        <Select.Icon><ChevronDown aria-hidden="true" size={16} /></Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner sideOffset={5} className="z-[130]">
          <Select.Popup className="admin-select-popup hud-panel hud-surface-popup hud-scrollbar max-h-64 min-w-[var(--anchor-width)] overflow-y-auto rounded-xl p-1.5 outline-none">
            <Select.List>
              {options.map((option) => <Select.Item
                key={option.value}
                value={option.value}
                disabled={option.disabled}
                className="hud-select-item flex min-h-10 cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm outline-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-45"
              >
                <Select.ItemText>{option.label}</Select.ItemText>
                <Select.ItemIndicator><Check aria-hidden="true" size={15} /></Select.ItemIndicator>
              </Select.Item>)}
            </Select.List>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  </div>;
}
