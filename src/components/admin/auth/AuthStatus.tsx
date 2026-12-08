"use client";

export type AuthStatusTone = "info" | "error" | "success";

export default function AuthStatus({ message, tone = "info", pending = false, progress = 0, id }: { message: string; tone?: AuthStatusTone; pending?: boolean; progress?: number; id?: string }) {
  return <div id={id} className="hud-login-status" role={tone === "error" ? "alert" : "status"} aria-live={tone === "error" ? "assertive" : "polite"} aria-atomic="true">
    {message && <p data-tone={tone}>{message}</p>}
    {pending && <div className="hud-login-progress" role="progressbar" aria-label="Authentication request" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}><span style={{ width: `${progress}%` }} /></div>}
  </div>;
}
