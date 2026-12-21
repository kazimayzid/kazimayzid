"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth/client";
import { AuthPanelHeading, useAdminAuthPhase } from "@/components/admin/auth/AdminAuthLayout";
import PasswordField from "@/components/admin/auth/PasswordField";
import AuthInput from "@/components/admin/auth/AuthInput";
import AuthButton from "@/components/admin/auth/AuthButton";
import AuthStatus from "@/components/admin/auth/AuthStatus";
import { SubmissionGate, validateAdminPassword } from "@/lib/auth/password-reset";
import { useAdminNavigation } from "@/components/admin/AdminHUD";

type Step = "request" | "password" | "verify" | "done";

export default function SetInitialPassword({ token, authError, verifyStep }: { token?: string; authError?: string; verifyStep: boolean }) {
  const router = useRouter();
  const startNavigation = useAdminNavigation();
  const resetGate = useRef(new SubmissionGate());
  const setupLinkGate = useRef(new SubmissionGate());
  const verificationGate = useRef(new SubmissionGate());
  const verificationSubmitGate = useRef(new SubmissionGate());
  const [step, setStep] = useState<Step>(verifyStep ? "verify" : token ? "password" : "request");
  const [pending, setPending] = useState(false);
  const [pendingAction, setPendingAction] = useState<"setup-link" | "password" | "send-code" | "verify" | null>(null);
  const [message, setMessage] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const setPhase = useAdminAuthPhase();

  useEffect(() => {
    if (token) window.history.replaceState(null, "", "/admin/reset-password");
  }, [token]);

  useEffect(() => {
    if (authError) setPhase("denied");
  }, [authError, setPhase]);

  async function sendSetupLink() {
    if (!setupLinkGate.current.begin()) return;
    setPending(true);
    setPendingAction("setup-link");
    setMessage("");
    setPhase("scanning");
    try {
      const response = await fetch("/api/admin/auth/initial-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}", cache: "no-store" });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "The setup email could not be sent.");
      setMessage("If the owner account is ready, a secure setup link has been sent to its email address.");
      setPhase("success");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The setup email could not be sent. Try again later.");
      setPhase("denied");
    } finally {
      setupLinkGate.current.end();
      setPendingAction(null);
      setPending(false);
    }
  }

  async function setInitialPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    if (!resetGate.current.begin()) return;
    const validationError = validateAdminPassword(password, confirmation);
    if (validationError) {
      setMessage(validationError);
      setPhase("denied");
      resetGate.current.end();
      return;
    }
    if (!token) {
      setMessage("This setup link is missing or expired. Request a new one.");
      setPhase("denied");
      resetGate.current.end();
      return;
    }
    setPending(true);
    setPendingAction("password");
    setPhase("scanning");
    try {
      const result = await authClient.resetPassword({ newPassword: password, token });
      if (result.error) {
        setMessage("This setup link is invalid or expired. Request a new one.");
        setPhase("denied");
        return;
      }
      setPassword("");
      setConfirmation("");
      setStep("verify");
      window.history.replaceState(null, "", "/admin/reset-password?verify=1");
      await sendVerificationCode();
    } catch {
      setMessage("The password could not be set. Request a new setup link and try again.");
      setPhase("denied");
    } finally {
      resetGate.current.end();
      setPendingAction(null);
      setPending(false);
    }
  }

  function completePasswordReset() {
    setStep("done");
    setPhase("success");
    setMessage("Your password was updated successfully. Redirecting to Admin Login…");
    window.setTimeout(() => {
      startNavigation("/admin/login?passwordReset=success");
      router.replace("/admin/login?passwordReset=success");
    }, 900);
  }

  async function sendVerificationCode() {
    if (!verificationGate.current.begin()) return;
    setMessage("");
    setPhase("scanning");
    setPending(true);
    setPendingAction("send-code");
    try {
      const response = await fetch("/api/admin/auth/verify-email", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "send" }), cache: "no-store" });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "A verification code could not be sent.");
      if (result.verified) completePasswordReset();
      else setMessage("A verification code has been sent to the owner email address.");
      if (!result.verified) setPhase("success");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "A verification code could not be sent. Try again later.");
      setPhase("denied");
    } finally {
      verificationGate.current.end();
      setPendingAction(null);
      setPending(false);
    }
  }

  async function verifyEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!verificationSubmitGate.current.begin()) return;
    const form = new FormData(event.currentTarget);
    const otp = String(form.get("otp") ?? "").trim();
    if (!/^\d{6}$/.test(otp)) {
      setMessage("Enter the 6-digit code from your email.");
      setPhase("denied");
      verificationSubmitGate.current.end();
      return;
    }
    setPending(true);
    setPendingAction("verify");
    setMessage("");
    setPhase("scanning");
    try {
      const response = await fetch("/api/admin/auth/verify-email", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "verify", otp }), cache: "no-store" });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "The verification code is invalid or expired.");
      completePasswordReset();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The verification code is invalid or expired.");
      setPhase("denied");
    } finally {
      verificationSubmitGate.current.end();
      setPendingAction(null);
      setPending(false);
    }
  }

  const heading = step === "request" ? "SET YOUR INITIAL PASSWORD" : step === "password" ? "SET NEW PASSCODE" : step === "verify" ? "VERIFY OWNER EMAIL" : "PASSWORD READY";
  const errorTone = /could not|invalid|expired|password must|password cannot|passwords do not match|enter the/i.test(message);
  const description = step === "verify" ? "Verify the owner email before using Admin. Enter the 6-digit code sent to that inbox." : "This page sets a password for the existing owner account. It does not create accounts.";

  return <section className="hud-login-form hud-auth-card">
    <AuthPanelHeading title={heading} description={description} />
    {step === "request" && <div className="hud-auth-actions">
      {authError && <AuthStatus message="This setup link is invalid or expired. Request a new one." tone="error" />}
      <AuthButton type="button" pending={pendingAction === "setup-link"} pendingLabel="SENDING LINK…" disabled={pending && pendingAction !== "setup-link"} onClick={() => void sendSetupLink()}>EMAIL MY SETUP LINK</AuthButton>
    </div>}
    {step === "password" && <form noValidate onSubmit={setInitialPassword} className="hud-auth-inner-form" aria-busy={pending}>
      <PasswordField id="new-password" name="password" label="NEW PASSWORD" autoComplete="new-password" minLength={8} maxLength={128} required value={password} onChange={(event) => setPassword(event.target.value)} />
      <PasswordField id="confirm-password" name="confirmPassword" label="CONFIRM PASSWORD" autoComplete="new-password" minLength={8} maxLength={128} required value={confirmation} onChange={(event) => setConfirmation(event.target.value)} invalid={Boolean(confirmation && confirmation !== password)} />
      <p className="hud-auth-hint">Use 8–128 characters. A unique passphrase is recommended.</p>
      <AuthButton pending={pendingAction === "password"} pendingLabel="SAVING PASSWORD…" disabled={pending && pendingAction !== "password"}>SET PASSWORD</AuthButton>
    </form>}
    {step === "verify" && <form onSubmit={verifyEmail} className="hud-auth-inner-form" aria-busy={pending}>
      <AuthInput id="verification-code" name="otp" label="EMAIL VERIFICATION CODE" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required placeholder="000000" />
      <AuthButton pending={pendingAction === "verify"} pendingLabel="VERIFYING…" disabled={pending && pendingAction !== "verify"}>VERIFY EMAIL</AuthButton>
      <AuthButton type="button" pending={pendingAction === "send-code"} pendingLabel="SENDING CODE…" disabled={pending && pendingAction !== "send-code"} className="hud-login-submit-secondary" onClick={() => void sendVerificationCode()}>SEND A NEW CODE</AuthButton>
    </form>}
    {step === "done" && <div className="hud-auth-actions"><p className="hud-auth-success">Password updated and email verified. Opening Admin Login…</p><Link href="/admin/login" className="hud-login-submit hud-auth-link">CONTINUE TO SIGN IN</Link></div>}
    <AuthStatus message={message} tone={errorTone ? "error" : step === "done" ? "success" : "info"} pending={pending && step !== "request"} progress={pending ? 55 : 0} />
    <Link href="/admin/login" className="hud-login-back">Back to Login</Link>
  </section>;
}
