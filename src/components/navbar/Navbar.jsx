"use client";

import { createElement, useEffect, useState } from "react";
import logo from "../../assets/logo.png";
import ThemeToggle from "./ThemeToggle";
import PublicMobileRadialNavigation from "./PublicMobileRadialNavigation";
import { publicNavigation } from "../../data/public-navigation";
export default function Navbar() {
  const [activeId, setActiveId] = useState("banner");

  useEffect(() => {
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
  }, []);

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
          <a href="#banner" className="command-brand" onClick={() => handleNavClick("banner")} aria-label="Kazi Mayzid home">
            <span className="command-brand-name">KAZI MAYZID<span className="command-brand-trail" aria-hidden="true"><i /></span></span>
            <span className="command-brand-tagline">FULL STACK DEVELOPER</span>
          </a>
          <span className="command-brand-divider" aria-hidden="true"><i /></span>
          <nav className="portfolio-command-nav" aria-label="Main navigation">
            <ul>
              {publicNavigation.map(({ label, id, icon }) => (
                <li key={id}>
                  <a
                    href={`#${id}`}
                    className="command-nav-link"
                    aria-current={activeId === id ? "location" : undefined}
                    onClick={() => handleNavClick(id)}
                  >
                    {createElement(icon, { className: "command-nav-icon", size: 23, strokeWidth: 1.6, "aria-hidden": "true" })}
                    <span className="command-nav-label">{label}</span>
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <div className="command-controls"><ThemeToggle /></div>
        </div>
      </header>

      <header className="portfolio-mobile-header glass-header fixed inset-x-0 top-0 z-50 md:hidden">
        <div className="flex items-center justify-between px-3 py-3">
          <a href="#banner" onClick={() => handleNavClick("banner")} aria-label="Kazi Mayzid home">
            <img src={logo.src} alt="Mayzid" className="h-auto w-[120px]" />
          </a>
          <span className="sr-only">Use the floating navigation button to browse the site.</span>
        </div>
      </header>
      <PublicMobileRadialNavigation links={publicNavigation} activeId={activeId} onNavigate={handleNavClick} />
    </div>
  );
}
