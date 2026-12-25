"use client";

import { useLenis } from "lenis/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentPropsWithoutRef } from "react";

type Props = ComponentPropsWithoutRef<"a"> & { href: string };

export default function PublicLink({ href, onClick, ...props }: Props) {
  const pathname = usePathname();
  const lenis = useLenis();

  // Let the existing Lenis anchor listener handle local sections. Next handles
  // cross-route fragments when it commits the destination page.
  if (pathname === "/" && href.startsWith("/#")) {
    return <a {...props} href={href.slice(1)} onClick={onClick} />;
  }
  if (pathname === "/" && href === "/") {
    return <a {...props} href="/" onClick={(event) => {
      onClick?.(event);
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey ||
          event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (window.location.hash || window.location.search) window.history.pushState(null, "", "/");
      // The wheel releases its scroll lock during the click's React commit.
      requestAnimationFrame(() => {
        if (lenis) lenis.scrollTo(0);
        else window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
      });
    }} />;
  }
  if (!href.startsWith("/") || href.startsWith("//")) return <a {...props} href={href} onClick={onClick} />;
  return <Link {...props} href={href} onClick={onClick} />;
}
