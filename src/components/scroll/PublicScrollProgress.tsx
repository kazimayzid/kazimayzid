"use client";

import { motion, useScroll, useTransform } from "motion/react";

const ProgressLine = motion.div;

export default function PublicScrollProgress() {
  const { scrollYProgress } = useScroll();
  const transform = useTransform(scrollYProgress, [0, 1], ["scaleX(0)", "scaleX(1)"]);

  return (
    <ProgressLine
      className="public-scroll-progress"
      style={{ transform }}
      aria-hidden="true"
    />
  );
}
