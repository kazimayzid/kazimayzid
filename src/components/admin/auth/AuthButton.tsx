"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";
import AsyncActionContent from "@/components/ui/AsyncActionContent";

type AuthButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  pending?: boolean;
  pendingLabel?: string;
  icon?: ReactNode;
};

export default function AuthButton({ children, pending = false, pendingLabel, icon, type = "submit", disabled, className, ...props }: AuthButtonProps) {
  return <button type={type} disabled={disabled || pending} aria-busy={pending || undefined} className={`hud-login-submit${className ? ` ${className}` : ""}`} {...props}>
    <AsyncActionContent pending={pending} pendingLabel={pendingLabel ?? children}>{icon}{children}</AsyncActionContent>
  </button>;
}
