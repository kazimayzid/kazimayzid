export type NavigationClickIntent = {
  currentHref: string;
  href: string;
  button?: number;
  metaKey?: boolean;
  ctrlKey?: boolean;
  shiftKey?: boolean;
  altKey?: boolean;
  target?: string | null;
  download?: boolean;
  defaultPrevented?: boolean;
};

export type NavigationSessionTarget = {
  targetRoute: string;
  sourceRoute: string;
  supersededRoutes: readonly string[];
};

export function getNavigationRouteKey(href: string, base?: string): string | null {
  try {
    const url = new URL(href, base);
    return `${url.pathname}${url.search}`;
  } catch {
    return null;
  }
}

function isPrivateRoute(pathname: string) {
  return pathname === "/admin" || pathname.startsWith("/admin/") || pathname === "/api" || pathname.startsWith("/api/");
}

export function getInternalNavigationTarget(intent: NavigationClickIntent): string | null {
  if (
    intent.defaultPrevented ||
    intent.button !== undefined && intent.button !== 0 ||
    intent.metaKey || intent.ctrlKey || intent.shiftKey || intent.altKey ||
    intent.download
  ) return null;

  const target = intent.target?.trim().toLowerCase();
  if (target && target !== "_self") return null;

  try {
    const current = new URL(intent.currentHref);
    const destination = new URL(intent.href, current);
    if (destination.protocol !== "http:" && destination.protocol !== "https:") return null;
    if (destination.origin !== current.origin) return null;
    if (isPrivateRoute(current.pathname) || isPrivateRoute(destination.pathname)) return null;

    const currentRoute = `${current.pathname}${current.search}`;
    const targetRoute = `${destination.pathname}${destination.search}`;
    if (currentRoute === targetRoute) return null;
    return targetRoute;
  } catch {
    return null;
  }
}

export function shouldCompleteNavigation(
  session: NavigationSessionTarget,
  committedRoute: string,
): boolean {
  if (committedRoute === session.targetRoute) return true;
  if (session.supersededRoutes.includes(committedRoute)) return false;
  return committedRoute !== session.sourceRoute;
}

export function navigationProgressAt(elapsedMs: number): number {
  const elapsedSeconds = Math.max(0, elapsedMs) / 1000;
  const earlyProgress = 0.9 * (1 - Math.exp(-elapsedSeconds / 0.65));
  const extendedProgress = elapsedSeconds > 2
    ? 0.06 * (1 - Math.exp(-(elapsedSeconds - 2) / 6))
    : 0;
  return Math.min(0.96, earlyProgress + extendedProgress);
}
