"use client";

import { createElement, useEffect, useState } from "react";
import { motion } from "motion/react";
import { Typewriter } from "react-simple-typewriter";
import { ArrowDown, Facebook, Github, Globe, Instagram, Link2, Linkedin, Mail, MessageCircle, Send, Twitter, Youtube } from "lucide-react";
import FlutedGlass from "./FlutedGlass";
import HeroVisual from "./HeroVisual";
import styles from "./Banner.module.css";

const introduction = "A curious and driven individual passionate about technology and digital innovation. I enjoy learning, solving problems, and creating meaningful solutions. Adaptable and collaborative, I thrive in dynamic environments and strive for growth and excellence in every project I take on, always aiming to make a positive impact....";
const heroStack = ["Next.js", "React", "TypeScript"];
const socialIcons = { github: Github, linkedin: Linkedin, email: Mail, x: Twitter, instagram: Instagram, youtube: Youtube, facebook: Facebook, telegram: Send, whatsapp: MessageCircle, website: Globe, other: Link2 };
const copyStagger = { hidden: {}, visible: { transition: { delayChildren: 0.08, staggerChildren: 0.12 } } };
const copyItem = {
  hidden: { opacity: 0, y: 14, filter: "blur(6px)" },
  visible: { opacity: 1, y: 0, filter: "blur(0px)", transition: { duration: 0.55, ease: [0.22, 0.72, 0.24, 1] } },
};

export default function Banner({ settings }) {
  const [showTypewriter, setShowTypewriter] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updateMotionPreference = () => setReduceMotion(motionPreference.matches);
    updateMotionPreference();
    setShowTypewriter(true);
    motionPreference.addEventListener("change", updateMotionPreference);
    return () => motionPreference.removeEventListener("change", updateMotionPreference);
  }, []);

  const roleContent = reduceMotion ? " Full Stack Developer" : (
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
  const introductionContent = reduceMotion ? introduction : showTypewriter ? (
    <Typewriter words={[introduction]} loop={1} cursor={false} typeSpeed={10} />
  ) : null;
  const motionItem = (tag, className, ...children) => createElement(motion[tag], { className, variants: copyItem }, ...children);
  const socials = settings.socialLinks.length > 0 ? createElement("div", { className: styles.socialLinks, role: "group", "aria-label": "Social profiles" },
    settings.socialLinks.map(({ platform, href, label }) => {
      const Icon = Object.hasOwn(socialIcons, platform) ? socialIcons[platform] : Link2;
      const email = href.startsWith("mailto:");
      return createElement(
      "a",
      { key: `${platform}-${label}`, href, target: email ? undefined : "_blank", rel: email ? undefined : "noopener noreferrer", "aria-label": label, title: label },
      createElement(Icon, { size: 17, "aria-hidden": "true" }),
    );
    }),
  ) : null;
  const heroMeta = createElement(motion.div, { className: styles.heroMeta, variants: copyItem },
    createElement("a", { className: styles.scrollHint, href: "#projects" },
      createElement("span", null, "Explore the work"),
      createElement(ArrowDown, { size: 15, "aria-hidden": "true" }),
    ),
  );
  const heroCopy = createElement(motion.div, {
    className: styles.copy,
    variants: copyStagger,
    initial: reduceMotion ? false : "hidden",
    animate: "visible",
  },
  motionItem("h1", styles.headline, "Building digital experiences that matter."),
  motionItem("p", styles.role, roleContent),
  motionItem("div", styles.introduction, introductionContent),
  motionItem("div", styles.actions,
    settings.cta.primaryVisible && createElement("a", { href: "#projects", className: styles.primaryAction }, createElement("span", null, settings.cta.primaryLabel)),
    settings.cta.secondaryVisible && settings.cvAvailable && createElement("a", { href: "/api/cv/download", className: styles.secondaryAction }, createElement("span", null, settings.cta.secondaryLabel)),
    createElement("a", { href: "#contact", className: styles.contactAction }, createElement("span", null, "Contact Me")),
  ),
  socials && motionItem("div", styles.socialRow, socials),
  heroMeta,
  );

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

      <div className={styles.heroGrid}>
        {heroCopy}
        <div className={styles.heroVisual}>
          <HeroVisual name="Kazi Mayzid" role="Full Stack Developer" stack={heroStack} domain="mayzid.dev" />
        </div>
      </div>
    </section>
  );
}
