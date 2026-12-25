"use client";

import { createElement, useEffect, useState } from "react";
import { motion as Motion } from "motion/react";
import { Typewriter } from "react-simple-typewriter";
import { ArrowDown, Facebook, Github, Globe, Instagram, Link2, Linkedin, Mail, MessageCircle, Send, Twitter, Youtube } from "lucide-react";
import { useNavigationLoading } from "../navigation-loading/NavigationLoadingContext";
import FlutedGlass from "./FlutedGlass";
import HeroVisual from "./HeroVisual";
import styles from "./Banner.module.css";

const introduction = "A curious and driven individual passionate about technology and digital innovation. I enjoy learning, solving problems, and creating meaningful solutions. Adaptable and collaborative, I thrive in dynamic environments and strive for growth and excellence in every project I take on, always aiming to make a positive impact....";
const heroStack = ["Next.js", "React", "TypeScript"];
const socialIcons = { github: Github, linkedin: Linkedin, email: Mail, x: Twitter, instagram: Instagram, youtube: Youtube, facebook: Facebook, telegram: Send, whatsapp: MessageCircle, website: Globe, other: Link2 };
const spring = { type: "spring", stiffness: 150, damping: 20, mass: 0.8 };
const step = 0.08;
const entrance = {
  hidden: { opacity: 0, y: 24, scale: 0.98 },
  visible: (delay = 0) => ({ opacity: 1, y: 0, scale: 1, transition: { ...spring, delay } }),
  instant: { opacity: 1, y: 0, scale: 1, transition: { duration: 0 } },
};
const visualEntrance = { ...entrance, hidden: { opacity: 0, y: 30, scale: 0.95 } };

export default function Banner({ settings }) {
  const { overlayPresent } = useNavigationLoading();
  const [started, setStarted] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updateMotionPreference = () => setReduceMotion(motionPreference.matches);
    updateMotionPreference();

    motionPreference.addEventListener("change", updateMotionPreference);
    return () => motionPreference.removeEventListener("change", updateMotionPreference);
  }, []);

  // Latch once per mount so navigation away never hides the outgoing Hero.
  useEffect(() => {
    if (!overlayPresent) setStarted(true);
  }, [overlayPresent]);

  const roleContent = !started || reduceMotion ? " Full Stack Developer" : (
    <Typewriter
      words={[" Full Stack Developer"]}
      loop={true}
      cursor
      cursorStyle="|"
      typeSpeed={70}
      deleteSpeed={50}
      delaySpeed={1500}
    />
  );
  const introductionContent = !started || reduceMotion ? introduction : (
    <Typewriter words={[introduction]} loop={1} cursor={false} typeSpeed={10} />
  );
  const actions = [
    settings.cta.primaryVisible && { href: "#projects", className: styles.primaryAction, label: settings.cta.primaryLabel },
    settings.cta.secondaryVisible && settings.cvAvailable && { href: "/api/cv/download", className: styles.secondaryAction, label: settings.cta.secondaryLabel },
    { href: "#contact", className: styles.contactAction, label: "Contact Me" },
  ].filter(Boolean);
  const socialStart = 3 * step + actions.length * 0.06;
  const hintStart = socialStart + settings.socialLinks.length * 0.04;

  return (
    <section
      id="banner"
      className={styles.hero}
    >
      <FlutedGlass />
      <svg className={styles.fold} viewBox="0 0 480 360" aria-hidden="true">
        <defs>
          <linearGradient id="hero-fold-fill" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--accent-soft)" stopOpacity=".22" />
            <stop offset="1" stopColor="var(--accent)" stopOpacity=".015" />
          </linearGradient>
        </defs>
        <path d="M190 0h290v270L350 110 250 190 190 0Z" fill="url(#hero-fold-fill)" stroke="var(--line)" strokeWidth="1" />
        <path d="M250 190 480 270M190 0l160 110" fill="none" stroke="var(--accent)" strokeOpacity=".25" strokeWidth="1" />
      </svg>

      <Motion.div
        className={styles.heroGrid}
        initial="hidden"
        animate={reduceMotion ? "instant" : started ? "visible" : "hidden"}
      >
        <div className={styles.copy}>
          <Motion.h1 className={styles.headline} variants={entrance} custom={step}>
            Building digital experiences that matter.
          </Motion.h1>
          <Motion.p className={styles.role} variants={entrance} custom={0}>{roleContent}</Motion.p>
          <Motion.div className={styles.introduction} variants={entrance} custom={2 * step}>
            <span aria-hidden="true" className={styles.measure}>{introduction}</span>
            <span>{introductionContent}</span>
          </Motion.div>
          <div className={styles.actions}>
            {actions.map(({ href, className, label }, index) => (
              <Motion.span key={href} variants={entrance} custom={3 * step + index * 0.06}>
                <a href={href} className={className}><span>{label}</span></a>
              </Motion.span>
            ))}
          </div>
          {settings.socialLinks.length > 0 && (
            <div className={styles.socialRow}>
              <div className={styles.socialLinks} role="group" aria-label="Social profiles">
                {settings.socialLinks.map(({ platform, href, label }, index) => {
                  const Icon = Object.hasOwn(socialIcons, platform) ? socialIcons[platform] : Link2;
                  const email = href.startsWith("mailto:");
                  return (
                    <Motion.span key={`${platform}-${label}`} variants={entrance} custom={socialStart + index * 0.04}>
                      <a href={href} target={email ? undefined : "_blank"} rel={email ? undefined : "noopener noreferrer"} aria-label={label} title={label}>
                        <Icon size={17} aria-hidden="true" />
                      </a>
                    </Motion.span>
                  );
                })}
              </div>
            </div>
          )}
          <Motion.div className={styles.heroMeta} variants={entrance} custom={hintStart}>
            {createElement("a", { className: styles.scrollHint, href: "#projects" },
              createElement("span", null, "Explore the work"),
              createElement(ArrowDown, { size: 15, "aria-hidden": "true" }),
            )}
          </Motion.div>
        </div>
        <Motion.div className={styles.heroVisual} variants={visualEntrance} custom={hintStart + step}>
          <HeroVisual name="Kazi Mayzid" role="Full Stack Developer" stack={heroStack} domain="mayzid.dev" />
        </Motion.div>
      </Motion.div>
    </section>
  );
}
