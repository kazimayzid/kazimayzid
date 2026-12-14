"use client";

import { useEffect, useRef } from "react";
import styles from "./Banner.module.css";

const STRIP_COUNT = 8;

/** Responsive vertical glass strips that follow the pointer and breathe. */
export default function FlutedGlass({ count = STRIP_COUNT, className = "" }) {
  const rootRef = useRef(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;

    const strips = Array.from(root.children).filter((element) => element instanceof HTMLElement);
    const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mid = (count - 1) / 2;
    let position = mid;
    let target = mid;
    let hovering = false;
    let frame = 0;

    const apply = () => {
      strips.forEach((strip, index) => {
        const scale = 1 + 1.7 * Math.exp(-((index - position) ** 2) / (2 * 1.21));
        strip.style.setProperty("--strip-scale", scale.toFixed(3));
      });
    };

    const onPointerMove = (event) => {
      if (event.pointerType && event.pointerType !== "mouse" && event.pointerType !== "pen") return;
      const bounds = root.getBoundingClientRect();
      const inside = event.clientX >= bounds.left && event.clientX <= bounds.right
        && event.clientY >= bounds.top && event.clientY <= bounds.bottom;
      hovering = inside;
      if (inside && bounds.width > 0) {
        target = ((event.clientX - bounds.left) / bounds.width) * count - 0.5;
      }
    };

    const onPointerLeave = () => { hovering = false; };

    const animate = (now) => {
      if (!hovering) target = mid + mid * Math.sin((now / 1000) * 0.55);
      position += (target - position) * 0.08;
      apply();
      frame = window.requestAnimationFrame(animate);
    };

    const syncMotion = () => {
      window.cancelAnimationFrame(frame);
      frame = 0;
      if (motionPreference.matches) {
        position = mid;
        target = mid;
        apply();
        return;
      }
      frame = window.requestAnimationFrame(animate);
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerleave", onPointerLeave);
    motionPreference.addEventListener("change", syncMotion);
    syncMotion();

    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerleave", onPointerLeave);
      motionPreference.removeEventListener("change", syncMotion);
    };
  }, [count]);

  return (
    <div ref={rootRef} className={`${styles.flutedGlass} ${className}`} aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <i key={index} className={styles.flutedStrip} style={{ "--enter-delay": `${index * 45}ms`, "--breathe-delay": `${index * -320}ms` }} />
      ))}
    </div>
  );
}
