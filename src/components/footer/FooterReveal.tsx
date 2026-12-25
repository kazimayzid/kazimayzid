"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { motion, useMotionValue, useReducedMotion, useScroll, useTransform } from "motion/react";
import styles from "./FooterReveal.module.css";

export default function FooterReveal({ children }: { children: ReactNode }) {
  const target = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target,
    offset: ["start end", "end end"],
    trackContentSize: true,
  });
  // Cancel the wrapper's travel so the panel stays anchored at the viewport bottom.
  // When only the decorative word extends below the fold, release the panel
  // into normal flow once its links have cleared the navigation.
  const travel = useMotionValue(0);
  const y = useTransform(() => Math.min(0, scrollYProgress.get() * 100 - travel.get()) + "%");
  const opacity = useTransform(scrollYProgress, [0, 0.72], [0.12, 1]);
  const rise = useTransform(scrollYProgress, [0, 0.55, 1], ["72%", "48%", "0%"]);

  useEffect(() => {
    const area = target.current;
    if (!area || reduced || typeof ResizeObserver === "undefined") return;
    const measure = () => {
      const available = window.visualViewport?.height ?? window.innerHeight;
      const footer = area.querySelector("footer");
      if (!footer || !area.offsetHeight) return;
      const clearance = available - 110;
      travel.set(Math.min(100, clearance / area.offsetHeight * 100));
      area.toggleAttribute("data-reveal", footer.offsetTop + footer.offsetHeight <= clearance);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(area);
    window.visualViewport?.addEventListener("resize", measure);
    window.addEventListener("resize", measure);
    measure();
    return () => {
      observer.disconnect();
      window.visualViewport?.removeEventListener("resize", measure);
      window.removeEventListener("resize", measure);
      area.removeAttribute("data-reveal");
    };
  }, [reduced, travel]);

  return <div ref={target} className={styles.window}>
    <motion.div className={styles.layer} style={{ y, opacity }}>
      {children}
      <div className={styles.edge} aria-hidden="true">
        <motion.span className={styles.word} style={{ y: rise }}>MAYZID</motion.span>
      </div>
    </motion.div>
  </div>;
}
