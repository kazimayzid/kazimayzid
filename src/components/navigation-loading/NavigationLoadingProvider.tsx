"use client";

import { AnimatePresence } from "motion/react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import NavigationLoadingOverlay from "./NavigationLoadingOverlay";
import { NavigationLoadingContext } from "./NavigationLoadingContext";
import {
  getInternalNavigationTarget,
  getNavigationRouteKey,
  shouldCompleteNavigation,
} from "./navigation-loading.logic";
import type { NavigationLoadingSession } from "./navigation-loading.types";

const NAVIGATION_FLAG = "data-navigation-loading";
const NAVIGATION_TIMEOUT_MS = 45_000;

function currentRouteKey() {
  return getNavigationRouteKey(window.location.href);
}

function getAnchorElement(target: EventTarget | null): HTMLAnchorElement | null {
  if (!(target instanceof Element)) return null;
  const anchor = target.closest("a[href]");
  return anchor instanceof HTMLAnchorElement ? anchor : null;
}

export default function NavigationLoadingProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<NavigationLoadingSession | null>(null);
  // A finished session still covers the page until Motion completes its exit.
  const [overlayPresent, setOverlayPresent] = useState(false);
  const activeSession = useRef<NavigationLoadingSession | null>(null);
  const lastCommittedRoute = useRef<string | null>(null);
  const sequence = useRef(0);
  const supersededRoutes = useRef(new Set<string>());

  const start = useCallback((href: string, previousRoute?: string | null) => {
    const targetRoute = getNavigationRouteKey(href, window.location.href);
    const sourceRoute = previousRoute ?? lastCommittedRoute.current ?? currentRouteKey();
    if (!targetRoute || !sourceRoute || targetRoute === sourceRoute) return;

    const previous = activeSession.current;
    if (previous?.targetRoute === targetRoute) return;

    if (previous) supersededRoutes.current.add(previous.targetRoute);
    supersededRoutes.current.delete(targetRoute);
    const next: NavigationLoadingSession = {
      id: ++sequence.current,
      targetRoute,
      sourceRoute: previous?.sourceRoute ?? sourceRoute,
      supersededRoutes: [...supersededRoutes.current],
      startedAt: previous && !previous.ready ? previous.startedAt : performance.now(),
      ready: false,
    };

    activeSession.current = next;
    document.documentElement.setAttribute(NAVIGATION_FLAG, "true");
    setOverlayPresent(true);
    setSession(next);
  }, []);

  const pageReady = useCallback((committedHref: string) => {
    const committedRoute = getNavigationRouteKey(committedHref);
    if (!committedRoute) return;
    lastCommittedRoute.current = committedRoute;
    const active = activeSession.current;
    if (!active || !shouldCompleteNavigation(active, committedRoute)) return;

    const ready: NavigationLoadingSession = { ...active, targetRoute: committedRoute, ready: true };
    activeSession.current = ready;
    setSession(ready);
  }, []);

  const finish = useCallback((sessionId: number) => {
    if (activeSession.current?.id !== sessionId) return;
    activeSession.current = null;
    supersededRoutes.current.clear();
    document.documentElement.removeAttribute(NAVIGATION_FLAG);
    setSession(null);
  }, []);

  useEffect(() => {
    lastCommittedRoute.current = currentRouteKey();
    const onClick = (event: MouseEvent) => {
      const anchor = getAnchorElement(event.target);
      if (!anchor) return;

      const target = getInternalNavigationTarget({
        currentHref: window.location.href,
        href: anchor.href,
        button: event.button,
        metaKey: event.metaKey,
        ctrlKey: event.ctrlKey,
        shiftKey: event.shiftKey,
        altKey: event.altKey,
        target: anchor.target,
        download: anchor.hasAttribute("download"),
        defaultPrevented: event.defaultPrevented,
      });
      if (target) start(target);
    };

    const onPopState = () => {
      const nextRoute = currentRouteKey();
      const active = activeSession.current;
      if (!nextRoute) return;
      if (active && nextRoute === active.sourceRoute) {
        const ready: NavigationLoadingSession = { ...active, targetRoute: nextRoute, ready: true };
        activeSession.current = ready;
        setSession(ready);
        return;
      }
      if (nextRoute !== active?.targetRoute && nextRoute !== lastCommittedRoute.current) {
        start(window.location.href, lastCommittedRoute.current);
      }
    };

    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", onPopState);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", onPopState);
    };
  }, [start]);

  useEffect(() => {
    if (!session || session.ready) return;
    const timeout = window.setTimeout(() => finish(session.id), NAVIGATION_TIMEOUT_MS);
    return () => window.clearTimeout(timeout);
  }, [finish, session]);

  const contextValue = { pageReady, overlayPresent };

  return (
    <NavigationLoadingContext.Provider value={contextValue}>
      {children}
      <AnimatePresence onExitComplete={() => {
        if (!activeSession.current) setOverlayPresent(false);
      }}>
        {session && <NavigationLoadingOverlay session={session} onFinish={finish} />}
      </AnimatePresence>
      <NavigationLoadingAnnouncement active={Boolean(session)} />
    </NavigationLoadingContext.Provider>
  );
}

function NavigationLoadingAnnouncement({ active }: { active: boolean }) {
  return active ? <span className="sr-only" role="status" aria-live="polite">Navigating to page</span> : null;
}
