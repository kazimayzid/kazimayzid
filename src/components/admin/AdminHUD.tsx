"use client";

import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Bell, Menu, UserRound, X } from "lucide-react";
import AdminSignOut from "@/components/admin/AdminSignOut";
import RadialNavigation from "@/components/admin/RadialNavigation";
import { adminNavigation, isAdminNavigationItemActive } from "@/components/admin/navigation";
import { getAdminNavigationTarget, getAdminRouteKey } from "@/components/admin/admin-navigation-feedback.logic";

export type AdminBackgroundState = "idle" | "scanning" | "denied" | "success";
const AdminBackgroundContext = createContext<Dispatch<SetStateAction<AdminBackgroundState>> | null>(null);
const ignoreBackgroundState: Dispatch<SetStateAction<AdminBackgroundState>> = () => undefined;
type AdminNavigationState = { begin: (destination?: string) => void; pendingRoute: string | null };
const AdminNavigationContext = createContext<AdminNavigationState>({ begin: () => undefined, pendingRoute: null });

export function useAdminNavigation() {
  return useContext(AdminNavigationContext).begin;
}

export function useAdminNavigationTarget() {
  return useContext(AdminNavigationContext).pendingRoute;
}

export function useAdminBackgroundState() {
  const setState = useContext(AdminBackgroundContext);
  return setState ?? ignoreBackgroundState;
}

export function AdminVisualShell({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AdminBackgroundState>("idle");
  return <AdminBackgroundContext.Provider value={setState}>
    <HUDBackground state={state} corners={false} className="hud-admin-background"><AdminNavigationFeedback>{children}</AdminNavigationFeedback></HUDBackground>
  </AdminBackgroundContext.Provider>;
}

function AdminNavigationFeedback({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeKey = getAdminRouteKey(`${pathname}?${searchParams.toString()}`);
  const active = useRef(false);
  const showTimer = useRef<number | null>(null);
  const timeoutTimer = useRef<number | null>(null);
  const [visible, setVisible] = useState(false);
  const [pendingRoute, setPendingRoute] = useState<string | null>(null);

  const finish = useCallback(() => {
    active.current = false;
    if (showTimer.current !== null) window.clearTimeout(showTimer.current);
    if (timeoutTimer.current !== null) window.clearTimeout(timeoutTimer.current);
    showTimer.current = null;
    timeoutTimer.current = null;
    setPendingRoute(null);
    setVisible(false);
  }, []);

  const begin = useCallback((destination?: string) => {
    active.current = true;
    setPendingRoute(destination ?? null);
    if (showTimer.current !== null) window.clearTimeout(showTimer.current);
    if (timeoutTimer.current !== null) window.clearTimeout(timeoutTimer.current);
    showTimer.current = window.setTimeout(() => {
      if (active.current) setVisible(true);
    }, 120);
    timeoutTimer.current = window.setTimeout(finish, 12_000);
  }, [finish]);

  useEffect(() => {
    if (pendingRoute !== null && pendingRoute === routeKey) finish();
  }, [finish, pendingRoute, routeKey]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (!(event.target instanceof Element)) return;
      const anchor = event.target.closest<HTMLAnchorElement>("a[href]");
      if (!anchor || anchor.hasAttribute("download") || (anchor.target && anchor.target !== "_self")) return;
      const destination = getAdminNavigationTarget(window.location.href, anchor.href);
      if (destination) begin(destination);
      else if (active.current && /^\/admin(?:\/|$)/.test(new URL(anchor.href).pathname)) begin(getAdminRouteKey(anchor.href));
    };
    const onSubmit = (event: SubmitEvent) => {
      const form = event.target;
      if (!(form instanceof HTMLFormElement) || form.method.toLowerCase() !== "get") return;
      const destination = new URL(form.action, window.location.href);
      new FormData(form).forEach((value, key) => {
        if (typeof value === "string") destination.searchParams.append(key, value);
      });
      const route = getAdminNavigationTarget(window.location.href, destination.toString());
      if (route) begin(route);
      else if (active.current && /^\/admin(?:\/|$)/.test(destination.pathname)) begin(getAdminRouteKey(destination.toString()));
    };
    const onPopState = () => {
      if (/^\/admin(?:\/|$)/.test(window.location.pathname)) begin(getAdminRouteKey(window.location.href));
      else finish();
    };

    document.addEventListener("click", onClick, true);
    document.addEventListener("submit", onSubmit, true);
    window.addEventListener("popstate", onPopState);
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("submit", onSubmit, true);
      window.removeEventListener("popstate", onPopState);
      finish();
    };
  }, [begin, finish]);

  const navigationState = useMemo(() => ({ begin, pendingRoute }), [begin, pendingRoute]);
  return <AdminNavigationContext.Provider value={navigationState}>
    <div className="hud-navigation-progress" data-visible={visible} role="progressbar" aria-label="Loading Admin page" aria-hidden={!visible} />
    {children}
  </AdminNavigationContext.Provider>;
}

export function HUDBackground({ children, className = "", corners = true, state }: { children: ReactNode; className?: string; corners?: boolean; state?: AdminBackgroundState }) {
  return <div className={`hud-root ${className}`} data-state={state}>
    <div className="hud-ambient" aria-hidden="true"><span className="hud-orb hud-orb-cyan" /><span className="hud-orb hud-orb-violet" /><span className="hud-orb hud-orb-amber" /></div>
    {corners && <><div className="hud-corner hud-corner-left">MAYZID.DEV / CONTROL NODE</div><div className="hud-corner hud-corner-right">SECURE ADMIN ACCESS</div></>}{children}
  </div>;
}

export function HUDTelemetry() {
  const [time, setTime] = useState("");
  useEffect(() => {
    const update = () => setTime(new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).format(new Date()));
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, []);
  return <><div className="hud-telemetry hud-telemetry-left"><span className="hud-telemetry-dot" />MAYZID.DEV<br />ADMIN ACCESS NODE<br />AUTH: EMAIL + PASSWORD</div><div className="hud-telemetry hud-telemetry-right">SYSTEM TIME {time || "--:--:--"}<br />AUTH PROVIDER <b>NEON MANAGED AUTH</b><br />SERVER CHECK REQUIRED</div></>;
}

export function ArcReactor({ small = false, large = false }: { small?: boolean; large?: boolean }) {
  const gradientId = `hud-reactor-${useId().replaceAll(":", "")}`;
  return <div className={`hud-reactor${small ? " hud-reactor-small" : ""}${large ? " hud-reactor-large" : ""}`} aria-hidden="true">
    <svg viewBox="0 0 200 200" role="presentation">
      <defs><radialGradient id={gradientId}><stop offset="0" stopColor="#fff" /><stop offset=".35" stopColor="var(--hud-cyan)" stopOpacity=".7" /><stop offset="1" stopColor="var(--hud-cyan)" stopOpacity="0" /></radialGradient></defs>
      <circle className="hud-reactor-glow" cx="100" cy="100" r="70" fill={`url(#${gradientId})`} opacity=".55" />
      <g className="hud-ring hud-ring-one" fill="none" stroke="var(--hud-cyan)" strokeWidth="2"><circle cx="100" cy="100" r="94" strokeDasharray="2 6" opacity=".6" /><circle cx="100" cy="100" r="88" strokeDasharray="90 30 20 30" strokeWidth="3" /></g>
      <g className="hud-ring hud-ring-two" fill="none" stroke="var(--hud-cyan)" strokeWidth="2"><circle cx="100" cy="100" r="72" strokeDasharray="40 12" opacity=".9" /><circle cx="100" cy="100" r="64" strokeDasharray="1 5" opacity=".7" /></g>
      <g className="hud-ring hud-ring-three" fill="none" stroke="var(--hud-cyan)" strokeWidth="5"><path d="M100 38a62 62 0 0 1 53 31" /><path d="M162 100a62 62 0 0 1-31 53" /><path d="M100 162a62 62 0 0 1-53-31" /><path d="M38 100a62 62 0 0 1 31-53" /></g>
      <polygon fill="none" stroke="var(--hud-cyan)" strokeWidth="2" opacity=".85" points="100,70 126,85 126,115 100,130 74,115 74,85" />
      <circle className="hud-reactor-core" cx="100" cy="100" r="13" />
    </svg>
  </div>;
}

export function GlassHUDCard({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`hud-panel hud-panel-elevated hud-panel-interactive rounded-2xl ${className}`}>{children}</section>;
}

export function StatusMessage({ children, tone = "info" }: { children: ReactNode; tone?: "info" | "error" | "success" }) {
  const color = tone === "error" ? "#ff7a86" : tone === "success" ? "#6dffb3" : "#83d9eb";
  return <p role={tone === "error" ? "alert" : "status"} aria-live={tone === "error" ? "assertive" : "polite"} style={{ color }} className="text-sm">{children}</p>;
}

export function DashboardSidebar({ open, close, newMessageCount }: { open: boolean; close: () => void; newMessageCount: number | null }) {
  const pathname = usePathname();
  const pendingRoute = useAdminNavigationTarget();
  return <>
    {open && <button aria-label="Close navigation" onClick={close} className="hud-nav-scrim fixed inset-0 z-10 lg:hidden" />}
    <aside className="hud-sidebar" data-open={open} aria-label="Admin navigation">
      <div className="mb-8 flex items-center gap-3"><ArcReactor small /><div><div className="hud-brand text-sm">MAYZID.DEV</div><div className="hud-muted mt-1 text-[10px] tracking-[.2em]">CONTROL SYSTEM</div></div><button className="ml-auto text-cyan-100 lg:hidden" aria-label="Close navigation" onClick={close}><X size={20} /></button></div>
      <p className="hud-muted mb-2 px-2 text-[10px] font-bold tracking-[.2em]">COMMAND MENU</p>
      <nav className="space-y-1">{adminNavigation.map(({ label, icon: Icon, href, active }) => active
        ? (() => {
          const pendingPath = pendingRoute ? new URL(pendingRoute, "http://admin.local").pathname : null;
          const isPending = pendingRoute === getAdminRouteKey(href)
            || (pendingPath !== null && pendingPath !== href && isAdminNavigationItemActive(href, pendingPath));
          const messageLabel = label === "Messages" && newMessageCount !== null && newMessageCount > 0 ? `${label}, ${newMessageCount} new messages` : label;
          return <Link key={label} href={href} aria-current={isAdminNavigationItemActive(href, pathname) ? "page" : undefined} aria-busy={isPending || undefined} aria-label={isPending ? `${messageLabel}, loading` : messageLabel} onClick={close} className="hud-nav-link"><Icon size={17} /><span>{label}</span>{isPending && <><span className="hud-nav-spinner" aria-hidden="true" /><span className="sr-only" role="status" aria-live="polite">Loading {label}</span></>}{label === "Messages" && newMessageCount !== null && newMessageCount > 0 && <span className="ml-auto inline-flex min-w-5 items-center justify-center rounded-full border border-cyan-200/40 bg-cyan-300/10 px-1.5 py-0.5 text-[10px] font-bold text-cyan-100">{newMessageCount > 99 ? "99+" : newMessageCount}</span>}</Link>;
        })()
        : <span key={label} aria-disabled="true" title="This module is not available yet" className="hud-nav-link cursor-default opacity-55"><Icon size={17} />{label}<span className="ml-auto text-[10px]">SOON</span></span>)}</nav>
      <div className="hud-panel mt-auto rounded-lg p-3"><div className="flex items-center gap-2 text-xs"><span className="hud-live-dot" />AUTH NODE ONLINE</div><p className="hud-muted mt-1 text-xs">Neon Managed Auth</p></div>
    </aside>
  </>;
}

export function DashboardShell({ email, children, newMessageCount: initialNewMessageCount }: { email: string; children: ReactNode; newMessageCount?: number }) {
  const [open, setOpen] = useState(false);
  const [wheelOpen, setWheelOpen] = useState(false);
  const [newMessageCount, setNewMessageCount] = useState<number | null>(initialNewMessageCount ?? null);
  const pathname = usePathname();
  useEffect(() => {
    if (initialNewMessageCount !== undefined) setNewMessageCount(initialNewMessageCount);
  }, [initialNewMessageCount]);
  useEffect(() => {
    if (!email) return;
    const controller = new AbortController();
    const refreshMessageCount = async () => {
      try {
        const response = await fetch("/api/admin/messages/summary", { cache: "no-store", signal: controller.signal });
        if (!response.ok) {
          setNewMessageCount(null);
          return;
        }
        const summary = await response.json() as { newMessages?: unknown };
        setNewMessageCount(typeof summary.newMessages === "number" && Number.isSafeInteger(summary.newMessages) && summary.newMessages >= 0 ? summary.newMessages : null);
      } catch {
        if (!controller.signal.aborted) setNewMessageCount(null);
      }
    };
    if (initialNewMessageCount === undefined) void refreshMessageCount();
    window.addEventListener("admin-messages-updated", refreshMessageCount);
    return () => {
      controller.abort();
      window.removeEventListener("admin-messages-updated", refreshMessageCount);
    };
  }, [email, pathname, initialNewMessageCount]);
  useEffect(() => {
    const breakpoint = window.matchMedia("(max-width: 700px)");
    const closeDrawerOnMobileWheel = () => { if (breakpoint.matches) setOpen(false); };
    closeDrawerOnMobileWheel();
    breakpoint.addEventListener("change", closeDrawerOnMobileWheel);
    return () => breakpoint.removeEventListener("change", closeDrawerOnMobileWheel);
  }, []);
  return <div className="hud-layout hud-dashboard" inert={open || wheelOpen}>
    <DashboardSidebar open={open} close={() => setOpen(false)} newMessageCount={newMessageCount} />
    <div className="hud-main hud-scrollbar">
      <div className="hud-topbar">
        <div className="flex items-center gap-3"><button className="hud-button hud-mobile-toggle min-h-10 p-2" aria-label={open ? "Close navigation" : "Open navigation"} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X size={19} /> : <Menu size={19} />}</button><div><p className="hud-muted text-[10px] font-semibold tracking-[.22em]">ADVANCED CONTROL SYSTEM</p><h1 className="hud-display mt-1 text-base sm:text-lg">COMMAND CENTER</h1></div></div>
        <div className="flex items-center gap-2 sm:gap-3"><div className="hidden items-center gap-2 text-xs sm:flex"><span className="hud-live-dot" />SESSION VERIFIED</div><button type="button" disabled aria-label="Notifications are not configured" title="Notifications are not configured" className="hud-panel grid h-10 w-10 place-items-center rounded-lg text-cyan-200 opacity-60"><Bell size={17} /></button><div className="hud-panel hidden max-w-[230px] items-center gap-2 rounded-lg px-3 py-2 text-xs sm:flex"><UserRound size={15} className="shrink-0 text-cyan-300" /><span className="truncate">{email}</span></div><AdminSignOut /></div>
      </div>
      {children}
    </div>
    <RadialNavigation onOpenChange={setWheelOpen} newMessageCount={newMessageCount ?? 0} />
  </div>;
}
