"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth/client";
import { AuthPanelHeading, useAdminAuthPhase } from "@/components/admin/auth/AdminAuthLayout";
import AuthInput from "@/components/admin/auth/AuthInput";
import PasswordField from "@/components/admin/auth/PasswordField";
import AuthButton from "@/components/admin/auth/AuthButton";
import AuthStatus from "@/components/admin/auth/AuthStatus";
import { useAdminNavigation } from "@/components/admin/AdminHUD";

type Status = { message: string; tone: "info" | "error" | "success" };

export default function SignInForm() {
  const router = useRouter();
  const startNavigation = useAdminNavigation();
  const formRef = useRef<HTMLFormElement>(null);
  const pendingRef = useRef(false);
  const setPhase = useAdminAuthPhase();
  const [status, setStatus] = useState<Status>({ message: "", tone: "info" });
  const [progress, setProgress] = useState(0);
  const [invalid, setInvalid] = useState({ email: false, password: false });
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("passwordReset") === "success") {
      setStatus({ message: "Passcode updated. Sign in with your new password.", tone: "success" });
      setPhase("success");
    }
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendingRef.current) return;
    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") ?? "").trim().toLowerCase();
    const password = String(formData.get("password") ?? "");
    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    const nextInvalid = { email: !validEmail, password: password.length === 0 };
    setInvalid(nextInvalid);
    setProgress(0);
    if (nextInvalid.email || nextInvalid.password) {
      setPhase("denied");
      setStatus({ message: !email || !password ? "Enter your operator email and passcode to continue." : "Enter a valid operator email address.", tone: "error" });
      const formNode = formRef.current;
      if (formNode) {
        formNode.dataset.shaking = "false";
        void formNode.offsetWidth;
        formNode.dataset.shaking = "true";
        window.setTimeout(() => { if (formNode.isConnected) formNode.dataset.shaking = "false"; }, 420);
      }
      return;
    }

    pendingRef.current = true;
    setPending(true);
    setPhase("scanning");
    setStatus({ message: "Validating credentials with Neon Auth…", tone: "info" });
    setProgress(28);
    let neonSignInSucceeded = false;
    try {
      const result = await authClient.signIn.email({ email, password });
      if (result.error) throw new Error("denied");
      neonSignInSucceeded = true;
      setStatus({ message: "Checking the server-authorized admin session…", tone: "info" });
      setProgress(68);
      const sessionResponse = await fetch("/api/admin/session", { cache: "no-store" });
      if (!sessionResponse.ok) throw new Error("denied");

      setPhase("success");
      setStatus({ message: "Access granted. Opening the command center…", tone: "success" });
      setProgress(100);
      await new Promise((resolve) => window.setTimeout(resolve, 300));
      const requested = new URLSearchParams(window.location.search).get("redirectTo") ?? "/admin/dashboard";
      const destination = new URL(requested, window.location.origin);
      const safePath = destination.origin === window.location.origin && (destination.pathname === "/admin" || destination.pathname.startsWith("/admin/"))
        ? `${destination.pathname}${destination.search}${destination.hash}`
        : "/admin/dashboard";
      startNavigation(safePath);
      router.replace(safePath);
      router.refresh();
    } catch {
      if (neonSignInSucceeded) await authClient.signOut({}).catch(() => undefined);
      setPhase("denied");
      setProgress(0);
      setStatus({ message: "Sign-in could not be completed. Check your details and try again.", tone: "error" });
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  }

  return <form ref={formRef} noValidate autoComplete="on" aria-busy={pending} onSubmit={submit} className="hud-login-form">
      <AuthPanelHeading title="ADVANCED CONTROL SYSTEM" />
      <AuthInput id="operator-email" name="email" label="OPERATOR EMAIL" type="email" autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder="name@example.com" invalid={invalid.email} aria-describedby={status.tone === "error" ? "login-status" : undefined} onChange={() => invalid.email && setInvalid((value) => ({ ...value, email: false }))} />
      <PasswordField id="operator-passcode" name="password" label="PASSCODE" autoComplete="current-password" placeholder="••••••••" invalid={invalid.password} aria-describedby={status.tone === "error" ? "login-status" : undefined} onChange={() => invalid.password && setInvalid((value) => ({ ...value, password: false }))} />
      <div className="hud-login-row"><Link href="/admin/forgot-password">Forgot passcode?</Link></div>
      <AuthButton id="authenticate" pending={pending} pendingLabel="VERIFYING…">AUTHENTICATE</AuthButton>
      <div id="login-status"><AuthStatus message={status.message} tone={status.tone} pending={pending} progress={progress} /></div>
    </form>;
}
