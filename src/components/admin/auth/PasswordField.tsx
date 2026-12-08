"use client";

import { useState, type ChangeEventHandler } from "react";
import { Eye, EyeOff } from "lucide-react";
import AuthInput from "@/components/admin/auth/AuthInput";

type PasswordFieldProps = {
  id: string;
  name: string;
  label: string;
  value?: string;
  onChange?: ChangeEventHandler<HTMLInputElement>;
  autoComplete: "current-password" | "new-password";
  placeholder?: string;
  invalid?: boolean;
  "aria-describedby"?: string;
  minLength?: number;
  maxLength?: number;
  required?: boolean;
};

export default function PasswordField({ id, name, label, value, onChange, autoComplete, placeholder, invalid, "aria-describedby": describedBy, minLength, maxLength, required }: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  return <AuthInput
    id={id}
    name={name}
    label={label}
    type={visible ? "text" : "password"}
    value={value}
    onChange={onChange}
    autoComplete={autoComplete}
    placeholder={placeholder}
    invalid={invalid}
    aria-describedby={describedBy}
    minLength={minLength}
    maxLength={maxLength}
    required={required}
    trailingAction={<button type="button" className="hud-passcode-toggle" aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`} aria-pressed={visible} onClick={() => setVisible((current) => !current)}>{visible ? <EyeOff size={18} /> : <Eye size={18} />}</button>}
  />;
}
