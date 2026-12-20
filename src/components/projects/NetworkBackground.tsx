"use client";

import { useEffect, useRef } from "react";

export interface NetworkBackgroundProps {
  /** Dot and line colour in dark mode, as space-separated RGB values. */
  colorRgb?: string;
  /** Dot and line colour in light mode, as space-separated RGB values. */
  lightColorRgb?: string;
  /** Particles per 10,000 px² of canvas area. */
  density?: number;
  /** Hard cap on particles, so very large screens stay smooth. */
  maxParticles?: number;
  /** Two particles closer than this (px) are joined by a line. */
  linkDistance?: number;
  /** Movement speed multiplier. */
  speed?: number;
  /** Dot radius in px. */
  dotSize?: number;
  /** Peak opacity of the lines between particles (0 to 1). */
  linkOpacity?: number;
  /** Particles near the pointer reach towards it. */
  interactive?: boolean;
  /** Distance (px) at which the pointer starts to connect to particles. */
  pointerRadius?: number;
  /** true: covers the screen (fixed); false: fills its positioned parent. */
  fixed?: boolean;
  /** Pause this canvas while the global navigation overlay owns the network animation. */
  pauseWhenNavigationLoading?: boolean;
  className?: string;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export default function NetworkBackground({
  colorRgb = "159 192 238",
  lightColorRgb = "65 107 156",
  density = 0.7,
  maxParticles = 110,
  linkDistance = 125,
  speed = 0.72,
  dotSize = 1.5,
  linkOpacity = 0.24,
  interactive = true,
  pointerRadius = 170,
  fixed = false,
  pauseWhenNavigationLoading = true,
  className = "",
}: NetworkBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    let width = 0;
    let height = 0;
    let particles: Particle[] = [];
    let frame = 0;
    let last = 0;
    let visible = true;
    let navigationPaused = pauseWhenNavigationLoading && document.documentElement.hasAttribute("data-navigation-loading");
    let activeColor = colorRgb;
    const pointer = { x: -9999, y: -9999 };
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const isLight = () => document.documentElement.getAttribute("data-theme") === "light";
    const rgba = (alpha: number) => {
      const [r, g, b] = activeColor.trim().split(/\s+/);
      return `rgba(${r},${g},${b},${alpha})`;
    };

    const spawn = (): Particle => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.6 * speed,
      vy: (Math.random() - 0.5) * 0.6 * speed,
    });

    const step = (dt: number) => {
      for (const particle of particles) {
        particle.x += particle.vx * dt;
        particle.y += particle.vy * dt;
        if (particle.x < 0 || particle.x > width) particle.vx *= -1;
        if (particle.y < 0 || particle.y > height) particle.vy *= -1;
        if (interactive) {
          const dx = pointer.x - particle.x;
          const dy = pointer.y - particle.y;
          if (dx * dx + dy * dy < pointerRadius * pointerRadius) {
            particle.x += dx * 0.004 * dt;
            particle.y += dy * 0.004 * dt;
          }
        }
      }
    };

    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      const linkDistanceSquared = linkDistance * linkDistance;
      const pointerRadiusSquared = pointerRadius * pointerRadius;
      ctx.lineWidth = 1;

      for (let i = 0; i < particles.length; i++) {
        const particle = particles[i];
        ctx.fillStyle = rgba(0.72);
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, dotSize, 0, Math.PI * 2);
        ctx.fill();

        for (let j = i + 1; j < particles.length; j++) {
          const other = particles[j];
          const dx = particle.x - other.x;
          const dy = particle.y - other.y;
          const distanceSquared = dx * dx + dy * dy;
          if (distanceSquared < linkDistanceSquared) {
            ctx.strokeStyle = rgba((1 - Math.sqrt(distanceSquared) / linkDistance) * linkOpacity);
            ctx.beginPath();
            ctx.moveTo(particle.x, particle.y);
            ctx.lineTo(other.x, other.y);
            ctx.stroke();
          }
        }

        if (interactive) {
          const dx = particle.x - pointer.x;
          const dy = particle.y - pointer.y;
          const distanceSquared = dx * dx + dy * dy;
          if (distanceSquared < pointerRadiusSquared) {
            ctx.strokeStyle = rgba((1 - Math.sqrt(distanceSquared) / pointerRadius) * 0.48);
            ctx.beginPath();
            ctx.moveTo(particle.x, particle.y);
            ctx.lineTo(pointer.x, pointer.y);
            ctx.stroke();
          }
        }
      }
    };

    const resize = () => {
      const box = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = box.width;
      height = box.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const target = Math.min(maxParticles, Math.round(((width * height) / 10000) * density));
      while (particles.length < target) particles.push(spawn());
      particles.length = Math.min(particles.length, target);
      particles.forEach((particle) => {
        particle.x = Math.min(particle.x, width);
        particle.y = Math.min(particle.y, height);
      });
      if (motion.matches) draw();
    };

    const loop = (now: number) => {
      const delta = Math.min((now - last) / 16.67, 3);
      last = now;
      step(delta);
      draw();
      frame = requestAnimationFrame(loop);
    };

    const start = () => {
      cancelAnimationFrame(frame);
      if (motion.matches || !visible || navigationPaused) return;
      last = performance.now();
      frame = requestAnimationFrame(loop);
    };

    const updateTheme = () => {
      activeColor = isLight() ? lightColorRgb : colorRgb;
      draw();
    };
    const onMotionChange = () => {
      if (motion.matches) {
        cancelAnimationFrame(frame);
        draw();
      } else start();
    };
    const onNavigationState = () => {
      navigationPaused = pauseWhenNavigationLoading && document.documentElement.hasAttribute("data-navigation-loading");
      if (navigationPaused) cancelAnimationFrame(frame);
      else start();
    };
    const onPointerMove = (event: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      pointer.x = event.clientX - box.left;
      pointer.y = event.clientY - box.top;
    };
    const onPointerLeave = () => {
      pointer.x = pointer.y = -9999;
    };

    updateTheme();
    resize();
    start();

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);
    const visibilityObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      start();
    });
    visibilityObserver.observe(canvas);
    const themeObserver = new MutationObserver(updateTheme);
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    const navigationObserver = new MutationObserver(onNavigationState);
    navigationObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-navigation-loading"] });
    motion.addEventListener("change", onMotionChange);
    if (interactive) {
      window.addEventListener("pointermove", onPointerMove, { passive: true });
      document.documentElement.addEventListener("pointerleave", onPointerLeave);
    }

    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      visibilityObserver.disconnect();
      themeObserver.disconnect();
      navigationObserver.disconnect();
      motion.removeEventListener("change", onMotionChange);
      window.removeEventListener("pointermove", onPointerMove);
      document.documentElement.removeEventListener("pointerleave", onPointerLeave);
    };
  }, [colorRgb, lightColorRgb, density, maxParticles, linkDistance, speed, dotSize, linkOpacity, interactive, pointerRadius, pauseWhenNavigationLoading]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none inset-0 h-full w-full ${fixed ? "fixed" : "absolute"} ${className}`}
      style={{ zIndex: fixed ? -1 : 0 }}
    />
  );
}
