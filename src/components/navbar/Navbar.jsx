"use client";

import Container from "../container/Container";
import { Menu, X } from "lucide-react";
import logo from "../../assets/logo.png";
import { useState } from "react";
import { Github, Linkedin } from "lucide-react";
export default function Navbar() {
  const [show, setShow] = useState(false);
  const navLinks = ["About", "Projects", "Services", "Skills"];

  const links = [
    {
      icon: Github,
      link: "https://github.com/kazimayzid",
    },
    {
      icon: Linkedin,
      link: "https://www.linkedin.com/in/kazi-mayzid-46903733b",
    },
  ];

  return (
    <div>
      <header className="hidden md:block fixed w-full top-0 z-50 bg-bg  shadow-md transition-colors duration-300">
        <Container>
          <div className="flex justify-between items-center py-4">
            <div className="flex-shrink-0">
              <a href="#banner">
                <img src={logo.src} alt="Mayzid" className="w-[180px] h-auto" />
              </a>
            </div>

            <nav className="hidden md:flex items-center gap-6 font-medium text-navtext ">
              {navLinks.map((section) => (
                <a
                  key={section}
                  href={`#${section.toLowerCase()}`}
                  className="relative px-3 py-1 cursor-pointer group transition-all focus-visible:outline-2 focus-visible:outline-offset-4"
                >
                  <span className="relative z-10 font-inter">{section}</span>
                  <span className="absolute left-0 bottom-0 w-0 h-0.5 bg-hoverColor transition-all group-hover:w-full"></span>
                </a>
              ))}
            </nav>
            <div className="flex items-center gap-4">
              <a href="#contact" className="px-5 py-2 rounded-lg border border-borderColor bg-bg font-medium hover:bg-hoverColor text-navtext hover:text-navtext transition-all duration-300 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4">
                Contact
              </a>

            </div>
          </div>
        </Container>
      </header>
      <div className="md:hidden py-4 px-1 fixed w-full top-0 z-50 bg-bg shadow-md transition-colors duration-300">
        <div className="flex justify-between items-center">
          <div className="flex-shrink-0">
            <a href="#banner">
              <img src={logo.src} alt="Mayzid" className="w-[120px] h-auto" />
            </a>
          </div>
          <div className=" flex items-center gap-x-2">
            <button
              type="button"
              aria-label={show ? "Close navigation" : "Open navigation"}
              aria-expanded={show}
              onClick={() => setShow(!show)}
              className="text-headingColor focus-visible:outline-2 focus-visible:outline-offset-4"
            >
              {show ? <X size={35} /> : <Menu size={35} />}
            </button>
          </div>
        </div>
      </div>
      {show && (
        <nav aria-label="Mobile navigation" className="fixed py-5 px-10 ml-auto top-0 z-50 bg-bg shadow-md transition-colors duration-300 flex flex-col items-center mt-15 backdrop-blur-md text-3xl w-full text-detailsColor">
          {navLinks.map((section) => (
            <a
              key={section}
              href={`#${section.toLowerCase()}`}
              onClick={() => setShow(false)}
              className="relative mt-3 px-3 py-1 cursor-pointer group transition-all focus-visible:outline-2 focus-visible:outline-offset-4"
            >
              <span className="relative z-10">
                {section}
              </span>
              <span className="absolute left-0 bottom-0 w-0 h-0.5 bg-hoverColor transition-all group-hover:w-full"></span>
            </a>
          ))}
          <div className="flex gap-4 mt-5">
            {links.map((item, i) => {
              const Icon = item.icon;
              return (
                <a
                  key={i}
                  href={item.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-headingColor hover:text-bg border-[1px] border-hoverColor p-2 rounded-full hover:bg-bghover duration-300"
                >
                  <Icon size={20} aria-hidden="true" />
                  <span className="sr-only">{item.icon === Github ? "GitHub" : "LinkedIn"}</span>
                </a>
              );
            })}
          </div>
          <div className="flex items-center gap-4">
            <a
              href="#contact"
              onClick={() => setShow(false)}
              className="px-5 py-2 rounded-lg border border-borderColor bg-bg font-medium hover:bg-hoverColor text-detailsColor hover:text-navtext transition-all duration-300 cursor-pointer mt-5 focus-visible:outline-2 focus-visible:outline-offset-4"
            >
              Contact
            </a>
          </div>
        </nav>
      )}
    </div>
  );
}
