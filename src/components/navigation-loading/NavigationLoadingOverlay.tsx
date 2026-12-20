"use client";

import { motion, useReducedMotion } from "motion/react";
import NetworkBackground from "@/components/projects/NetworkBackground";
import LoadingFillLogo from "./LoadingFillLogo";
import type { NavigationLoadingSession } from "./navigation-loading.types";
import styles from "./NavigationLoadingOverlay.module.css";

type NavigationLoadingOverlayProps = {
  session: NavigationLoadingSession;
  onFinish: (sessionId: number) => void;
};

export default function NavigationLoadingOverlay({ session, onFinish }: NavigationLoadingOverlayProps) {
  const reduceMotion = useReducedMotion() ?? false;
  return (
    <motion.div
      className={styles.overlay}
      aria-hidden="true"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduceMotion ? 0 : 0.14, ease: "easeOut" }}
    >
      <NetworkBackground
        className={styles.networkCanvas}
        colorRgb="159 192 238"
        lightColorRgb="65 107 156"
        pauseWhenNavigationLoading={false}
      />
      <LoadingFillLogo session={session} onFinish={onFinish} />
      <span className={styles.status} role="status" aria-live="polite">Loading page</span>
    </motion.div>
  );
}
