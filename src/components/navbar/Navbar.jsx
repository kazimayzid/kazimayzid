"use client";

import { createElement, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import ThemeToggle from "./ThemeToggle";
import NavbarBrand from "./NavbarBrand";
import PublicMobileRadialNavigation from "./PublicMobileRadialNavigation";
import { publicNavigation } from "../../data/public-navigation";

function NavigationAnchor({ href, className, onClick, children, ariaLabel, ariaCurrent }) {
  const shared = { className, onClick, "aria-label": ariaLabel, "aria-current": ariaCurrent };
  return href.startsWith("/")
    ? <Link href={href} {...shared}>{children}</Link>
    : <a href={href} {...shared}>{children}</a>;
}

export default function Navbar({ showAboutTeaser = true }) {
  const [activeId, setActiveId] = useState("banner");
  const pathname = usePathname();
  const navigationLinks = publicNavigation.map((item) => ({
    ...item,
    href: item.id === "about" && (!showAboutTeaser || pathname !== "/") ? "/about" : pathname === "/" ? `#${item.id}` : `/#${item.id}`,
  }));

  useEffect(() => {
    if (pathname !== "/") {
      setActiveId(pathname === "/about" ? "about" : pathname === "/projects" ? "projects" : "banner");
      return;
    }
    let frame = 0;
    const updateActiveSection = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) {
          setActiveId("contact");
          return;
        }
        let current = "banner";
        for (const { id } of publicNavigation) {
          const section = document.getElementById(id);
          if (section && section.getBoundingClientRect().top <= 160) current = id;
        }
        setActiveId(current);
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

  const handleNavClick = (id) => {
    setActiveId(id);
  };

  return (
    <div className="portfolio-navbar">
      <header className="portfolio-command-bar fixed inset-x-0 top-0 z-50 hidden">
        <div className="command-decor" aria-hidden="true">
          <span className="command-flare command-flare-one" />
          <span className="command-flare command-flare-two" />
          <span className="command-chevron" />
        </div>
        <div className="portfolio-command-inner">
          <NavigationAnchor href={pathname === "/" ? "#banner" : "/#banner"} className="command-brand" onClick={() => handleNavClick("banner")} ariaLabel="Kazi Mayzid home">
            <NavbarBrand />
          </NavigationAnchor>
          <span className="command-brand-divider" aria-hidden="true"><i /></span>
          <nav className="portfolio-command-nav" aria-label="Main navigation">
            <ul>
              {navigationLinks.map(({ label, id, icon, href }) => (
                <li key={id}>
                  <NavigationAnchor
                    href={href}
                    className="command-nav-link"
                    onClick={() => handleNavClick(id)}
                    ariaCurrent={activeId === id ? "location" : undefined}
                  >
                    {createElement(icon, { className: "command-nav-icon", size: 23, strokeWidth: 1.6, "aria-hidden": "true" })}
                    <span className="command-nav-label">{label}</span>
                  </NavigationAnchor>
                </li>
              ))}
            </ul>
          </nav>
          <div className="command-controls"><ThemeToggle /></div>
        </div>
      </header>

      <header className="portfolio-mobile-header glass-header fixed inset-x-0 top-0 z-50 md:hidden">
        <div className="flex items-center justify-between px-3 py-3">
          <NavigationAnchor href={pathname === "/" ? "#banner" : "/#banner"} className="command-brand" onClick={() => handleNavClick("banner")} ariaLabel="Kazi Mayzid home">
            <NavbarBrand />
          </NavigationAnchor>
          <span className="sr-only">Use the floating navigation button to browse the site.</span>
        </div>
      </header>
      <PublicMobileRadialNavigation links={navigationLinks} activeId={activeId} onNavigate={handleNavClick} />
    </div>
  );
}
