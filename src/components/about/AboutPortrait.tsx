"use client";

import { motion, useReducedMotion, type Variants } from "motion/react";
import ParticlePortrait from "../banner/ParticlePortrait";
import styles from "./AboutPortrait.module.css";

const reveal: Variants = {
  hidden: { opacity: 0, y: 18 },
  visible: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 72, damping: 19 } },
};

export default function AboutPortrait() {
  const reduceMotion = useReducedMotion();

  return (
    <motion.div
      className={styles.portraitReveal}
      variants={reveal}
      initial={reduceMotion ? false : "hidden"}
      whileInView={reduceMotion ? undefined : "visible"}
      viewport={{ once: true, amount: 0.25 }}
      aria-hidden="true"
    >
      <ParticlePortrait />
    </motion.div>
  );
}
