"use client";

import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";
import { useEffect } from "react";
import NavbarBrand from "@/components/navbar/NavbarBrand";
import { navigationProgressAt } from "./navigation-loading.logic";
import type { NavigationLoadingSession } from "./navigation-loading.types";
import styles from "./NavigationLoadingOverlay.module.css";

type LoadingFillLogoProps = {
  session: NavigationLoadingSession;
  onFinish: (sessionId: number) => void;
};

export default function LoadingFillLogo({ session, onFinish }: LoadingFillLogoProps) {
  const reduceMotion = useReducedMotion() ?? false;
  const progress = useMotionValue(0);
  const spring = useSpring(progress, { stiffness: 260, damping: 32, mass: 0.7 });
  const clipPath = useTransform(spring, (value) => `inset(0 ${(1 - value) * 100}% 0 0)`);

  useEffect(() => {
    if (session.ready) {
      const elapsed = performance.now() - session.startedAt;
      const quickNavigation = elapsed < 500;
      if (reduceMotion) {
        progress.set(0.36);
      } else if (quickNavigation) {
        progress.set(navigationProgressAt(elapsed));
      } else {
        progress.set(1);
      }
      const timeout = window.setTimeout(
        () => onFinish(session.id),
        reduceMotion ? 80 : quickNavigation ? 100 : 210,
      );
      return () => window.clearTimeout(timeout);
    }

    if (reduceMotion) {
      progress.set(0.36);
      return;
    }

    let frame = 0;
    const update = () => {
      progress.set(navigationProgressAt(performance.now() - session.startedAt));
      frame = window.requestAnimationFrame(update);
    };
    frame = window.requestAnimationFrame(update);
    return () => window.cancelAnimationFrame(frame);
  }, [onFinish, progress, reduceMotion, session.id, session.ready, session.startedAt]);

  return (
    <div className={styles.logoStack} aria-hidden="true">
      <span className={styles.logoBase}><NavbarBrand /></span>
      <motion.span className={styles.logoFill} style={{ clipPath }}><NavbarBrand /></motion.span>
    </div>
  );
}
