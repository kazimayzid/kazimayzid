"use client";

import type { InputHTMLAttributes, ReactNode } from "react";

type AuthInputProps = {
  id: string;
  label: string;
  trailingAction?: ReactNode;
  invalid?: boolean;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "aria-invalid">;

export default function AuthInput({ id, label, trailingAction, invalid = false, ...inputProps }: AuthInputProps) {
  return <div className="hud-login-field" data-invalid={invalid}>
    <label htmlFor={id}>{label}</label>
    {trailingAction
      ? <div className="hud-passcode-wrap"><input id={id} aria-invalid={invalid} {...inputProps} />{trailingAction}</div>
      : <input id={id} aria-invalid={invalid} {...inputProps} />}
  </div>;
}

