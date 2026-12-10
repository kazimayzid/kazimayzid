"use client";

import { createElement, useEffect, useState } from "react";
import { BriefcaseBusiness, House, Mail, Menu, Sparkles, UserRound, Wrench, X } from "lucide-react";
import logo from "../../assets/logo.png";
import ThemeToggle from "./ThemeToggle";
import { portfolioSocialLinks } from "../../data/portfolio-links";

const navLinks = [
  { label: "Home", id: "banner", icon: House },
  { label: "About", id: "about", icon: UserRound },
  { label: "Skills", id: "skills", icon: Sparkles },
  { label: "Projects", id: "projects", icon: BriefcaseBusiness },
  { label: "Services", id: "services", icon: Wrench },
  { label: "Contact", id: "contact", icon: Mail },
];

export default function Navbar() {
  const [show, setShow] = useState(false);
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
        for (const { id } of navLinks) {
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

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 701px)");
    const closeMenuOnDesktop = () => { if (desktop.matches) setShow(false); };
    closeMenuOnDesktop();
    desktop.addEventListener("change", closeMenuOnDesktop);
    return () => desktop.removeEventListener("change", closeMenuOnDesktop);
  }, []);

  const handleNavClick = (id) => {
    setActiveId(id);
    setShow(false);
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
              {navLinks.map(({ label, id, icon }) => (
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
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <button
              type="button"
              aria-label={show ? "Close navigation" : "Open navigation"}
              aria-expanded={show}
              aria-controls="portfolio-mobile-navigation"
              onClick={() => setShow((current) => !current)}
              className="glass-button glass-control grid h-11 w-11 place-items-center text-headingColor focus-visible:outline-2 focus-visible:outline-offset-4"
            >
              {show ? <X size={25} aria-hidden="true" /> : <Menu size={25} aria-hidden="true" />}
            </button>
          </div>
        </div>
      </header>

      <nav id="portfolio-mobile-navigation" aria-label="Main navigation" className={`portfolio-mobile-menu glass-header fixed inset-x-0 top-0 z-50 mt-[72px] ${show ? "flex" : "hidden"} flex-col items-center px-8 py-5 text-2xl text-detailsColor`}>
          <ul className="flex w-full flex-col items-center">
            {navLinks.map(({ label, id }) => (
              <li key={id} className="mt-2">
                <a href={`#${id}`} aria-current={activeId === id ? "location" : undefined} onClick={() => handleNavClick(id)} className="block rounded-lg px-4 py-2 focus-visible:outline-2 focus-visible:outline-offset-2">
                  {label}
                </a>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex gap-4">
            {portfolioSocialLinks.map(({ icon, href, label }) => (
              <a key={label} href={href} target="_blank" rel="noopener noreferrer" aria-label={label} className="glass-button glass-control p-2 text-headingColor">
                {createElement(icon, { size: 20, "aria-hidden": "true" })}
              </a>
            ))}
          </div>
      </nav>
    </div>
  );
}
