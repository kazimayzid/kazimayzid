export function getAdminRouteKey(href: string, base = "http://localhost") {
  const url = new URL(href, base);
  return `${url.pathname}${url.search}`;
}

export function getAdminNavigationTarget(currentHref: string, destinationHref: string) {
  try {
    const current = new URL(currentHref);
    const destination = new URL(destinationHref, current);
    if (destination.origin !== current.origin || !/^\/admin(?:\/|$)/.test(destination.pathname)) return null;
    const currentRoute = `${current.pathname}${current.search}`;
    const destinationRoute = `${destination.pathname}${destination.search}`;
    return destinationRoute === currentRoute ? null : destinationRoute;
  } catch {
    return null;
  }
}
