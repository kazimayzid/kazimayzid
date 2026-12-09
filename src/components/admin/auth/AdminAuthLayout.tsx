"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { ArcReactor, HUDTelemetry, useAdminBackgroundState } from "@/components/admin/AdminHUD";

export type AdminAuthPhase = "idle" | "scanning" | "denied" | "success";
const AuthPhaseContext = createContext<(phase: AdminAuthPhase) => void>(() => undefined);
const Footer = () => <p className="hud-login-footer">SECURE ADMIN ACCESS • MAYZID.DEV</p>;

export function useAdminAuthPhase() {
  return useContext(AuthPhaseContext);
}

export function AuthPanelHeading({ title, description }: { title: string; description?: string }) {
  return <div className="hud-login-heading"><h2>{title}</h2>{description && <p>{description}</p>}</div>;
}

export function AdminAuthLayout({ subtitle, children }: { subtitle: string; children: ReactNode }) {
  const [phase, setPhase] = useState<AdminAuthPhase>("idle");
  const [typedSubtitle, setTypedSubtitle] = useState("");
  const setBackgroundState = useAdminBackgroundState();

  useEffect(() => {
    setBackgroundState(phase);
    return () => setBackgroundState("idle");
  }, [phase, setBackgroundState]);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setTypedSubtitle(subtitle);
      return;
    }
    let index = 0;
    const timer = window.setInterval(() => {
      index += 1;
      setTypedSubtitle(subtitle.slice(0, index));
      if (index >= subtitle.length) window.clearInterval(timer);
    }, 34);
    return () => window.clearInterval(timer);
  }, [subtitle]);

  return <div className="hud-auth-page hud-login relative z-[1] flex min-h-screen w-full items-center justify-center px-4 py-12 sm:py-20">
    <HUDTelemetry />
    <AuthPhaseContext.Provider value={setPhase}>
      <main className="hud-login-stage" data-state={phase}>
        <ArcReactor large />
        <h1 className="hud-login-brand">MAYZID.DEV</h1>
        <p className="hud-login-subtitle" aria-label={subtitle}>{typedSubtitle}</p>
        {children}
        <Footer />
      </main>
    </AuthPhaseContext.Provider>
  </div>;
}
