"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AuthPanelHeading, useAdminAuthPhase } from "@/components/admin/auth/AdminAuthLayout";
import AuthInput from "@/components/admin/auth/AuthInput";
import AuthButton from "@/components/admin/auth/AuthButton";
import AuthStatus from "@/components/admin/auth/AuthStatus";
import { SubmissionGate, submitPasswordResetRequest } from "@/lib/auth/password-reset";

export default function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [invalid, setInvalid] = useState(false);
  const setPhase = useAdminAuthPhase();
  const gate = useRef(new SubmissionGate());
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setInvalid(true);
      setError("Enter a valid operator email address.");
      setPhase("denied");
      return;
    }
    if (!gate.current.begin()) return;
    setError(""); setMessage(""); setInvalid(false); setPending(true); setPhase("scanning");
    try {
      await submitPasswordResetRequest(normalizedEmail, () => setEmail(""));
      setMessage("If this address is eligible for Admin access, a password reset link will arrive by email.");
      setPhase("success");
    } catch {
      setError("Password recovery could not be completed. Try again later.");
      setPhase("denied");
    } finally { gate.current.end(); setPending(false); }
  }
  return <>
    <form noValidate onSubmit={submit} className="hud-login-form" aria-busy={pending}>
      <AuthPanelHeading title="PASSWORD RECOVERY" description="Enter your registered email address to recover your access." />
      <AuthInput id="recovery-email" name="email" label="OPERATOR EMAIL" type="email" required autoComplete="email" autoCapitalize="none" spellCheck={false} placeholder="name@example.com" value={email} onChange={(event) => { setEmail(event.target.value); setInvalid(false); setError(""); setMessage(""); }} invalid={invalid} aria-describedby="recovery-status" />
      <AuthButton pending={pending} pendingLabel="SENDING LINK…">SEND RECOVERY LINK</AuthButton>
      <AuthStatus id="recovery-status" message={error || message} tone={error ? "error" : message ? "success" : "info"} pending={pending} progress={pending ? 55 : 0} />
    </form>
    <Link href="/admin/login" className="hud-login-back"><ArrowLeft size={15} />Return to Login</Link>
  </>;
}
