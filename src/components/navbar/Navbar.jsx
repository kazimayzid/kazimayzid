"use client";

import { createElement, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import PublicLink from "./PublicLink";
import ThemeToggle from "./ThemeToggle";
import NavbarBrand from "./NavbarBrand";
import PublicMobileRadialNavigation from "./PublicMobileRadialNavigation";
import { activePageId, publicNavigation } from "../../data/public-navigation";

export default function Navbar() {
  const [sectionId, setSectionId] = useState("banner");
  const pathname = usePathname();
  const activeId = pathname === "/" ? sectionId : activePageId(pathname);
  const current = pathname === "/" ? "location" : "page";

  useEffect(() => {
    if (pathname !== "/") return;
    let frame = 0;
    const updateActiveSection = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) {
          setSectionId("contact");
          return;
        }
        let current = "banner";
        for (const { id } of publicNavigation) {
          const section = document.getElementById(id);
          if (section && section.getBoundingClientRect().top <= 160) current = id;
        }
        setSectionId(current);
      });
    };

    updateActiveSection();
    window.addEventListener("scroll", updateActiveSection, { passive: true });
    window.addEventListener("hashchange", updateActiveSection);
    window.addEventListener("popstate", updateActiveSection);
    window.addEventListener("pageshow", updateActiveSection);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", updateActiveSection);
      window.removeEventListener("hashchange", updateActiveSection);
      window.removeEventListener("popstate", updateActiveSection);
      window.removeEventListener("pageshow", updateActiveSection);
    };
  }, [pathname]);

  return (
    <div className="portfolio-navbar">
      <header className="portfolio-command-bar fixed inset-x-0 top-0 z-50 hidden">
        <div className="command-decor" aria-hidden="true">
          <span className="command-flare command-flare-one" />
          <span className="command-flare command-flare-two" />
          <span className="command-chevron" />
        </div>
        <div className="portfolio-command-inner">
          <PublicLink href="/" className="command-brand" aria-label="Kazi Mayzid home">
            <NavbarBrand />
          </PublicLink>
          <span className="command-brand-divider" aria-hidden="true"><i /></span>
          <nav className="portfolio-command-nav" aria-label="Main navigation">
            <ul>
              {publicNavigation.map(({ label, id, icon, href }) => (
                <li key={id}>
                  <PublicLink
                    href={href}
                    className="command-nav-link"
                    aria-current={activeId === id ? current : undefined}
                  >
                    {createElement(icon, { className: "command-nav-icon", size: 23, strokeWidth: 1.6, "aria-hidden": "true" })}
                    <span className="command-nav-label">{label}</span>
                  </PublicLink>
                </li>
              ))}
            </ul>
          </nav>
          <div className="command-controls"><ThemeToggle /></div>
        </div>
      </header>

      <header className="portfolio-mobile-header glass-header fixed inset-x-0 top-0 z-50 md:hidden">
        <div className="flex items-center justify-between px-3 py-3">
          <PublicLink href="/" className="command-brand" aria-label="Kazi Mayzid home">
            <NavbarBrand />
          </PublicLink>
          <span className="sr-only">Use the floating navigation button to browse the site.</span>
        </div>
      </header>
      <PublicMobileRadialNavigation links={publicNavigation} activeId={activeId} current={current} />
    </div>
  );
}
