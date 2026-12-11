"use client";

import { useEffect, useRef } from "react";
import styles from "./ParticlePortrait.module.css";

const GRID_WIDTH = 240;
const GRID_HEIGHT = 300;
const PARTICLE_LEVELS = [0.34, 0.56, 0.8, 1] as const;

type ParticlePortraitProps = {
  className?: string;
  particleCount?: number;
};

type ParticleField = {
  x: Float32Array;
  y: Float32Array;
  dissolve: Float32Array;
  phase: Float32Array;
  phaseAlt: Float32Array;
  amplitude: Float32Array;
  speed: Float32Array;
  level: Uint8Array;
  cursorX: Float32Array;
  cursorY: Float32Array;
};

export default function ParticlePortrait({ className, particleCount = 22000 }: ParticlePortraitProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d", { alpha: true });
    if (!canvas || !context) return;

    const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reducedMotion = motionPreference.matches;
    let inViewport = false;
    let pageVisible = document.visibilityState === "visible";
    let destroyed = false;
    let animationFrame = 0;
    let pixelRatio = 1;
    let width = 0;
    let height = 0;
    let scale = 1;
    let offsetX = 0;
    let offsetY = 0;
    let particleColor = "rgb(238, 243, 251)";
    let particleAlphaScale = 1;
    let field: ParticleField | null = null;
    const pointer = { x: -10000, y: -10000 };

    const resize = () => {
      const bounds = canvas.getBoundingClientRect();
      pixelRatio = Math.min(window.devicePixelRatio || 1, 1.7);
      width = Math.max(1, Math.round(bounds.width * pixelRatio));
      height = Math.max(1, Math.round(bounds.height * pixelRatio));
      canvas.width = width;
      canvas.height = height;
      updateParticlePalette();
      scale = Math.min(width / GRID_WIDTH, height / GRID_HEIGHT);
      offsetX = (width - GRID_WIDTH * scale) / 2;
      offsetY = (height - GRID_HEIGHT * scale) / 2;
      if (reducedMotion && field) draw(0, true);
    };

    const draw = (timestamp: number, still = false) => {
      if (!field || destroyed) return;
      const time = still ? 0 : timestamp / 1000;
      const { x, y, dissolve, phase, phaseAlt, amplitude, speed, level, cursorX, cursorY } = field;
      const particleSize = Math.max(1, scale * 0.42);
      const radius = scale * 22;
      const radiusSquared = radius * radius;

      context.clearRect(0, 0, width, height);
      for (let bucket = 0; bucket < PARTICLE_LEVELS.length; bucket += 1) {
        context.fillStyle = particleColor;
        context.globalAlpha = Math.min(1, PARTICLE_LEVELS[bucket] * particleAlphaScale);
        context.beginPath();

        for (let index = 0; index < x.length; index += 1) {
          if (level[index] !== bucket) continue;

          const breathe = Math.sin(time * 0.35 + phase[index] * 0.5) * 0.5 + 0.5;
          const spread = dissolve[index] * (0.4 + 0.6 * breathe);
          const px = offsetX + (x[index] + Math.sin(time * speed[index] + phase[index]) * amplitude[index] + spread * (10 + Math.sin(phaseAlt[index]) * 6) + Math.sin(time * 0.5 + phaseAlt[index]) * spread * 2) * scale + cursorX[index];
          const py = offsetY + (y[index] + Math.cos(time * speed[index] * 0.9 + phaseAlt[index]) * amplitude[index] - spread * (3 + Math.cos(phase[index]) * 5)) * scale + cursorY[index];

          if (!still) {
            const deltaX = px - pointer.x;
            const deltaY = py - pointer.y;
            const distanceSquared = deltaX * deltaX + deltaY * deltaY;
            if (distanceSquared < radiusSquared) {
              const force = (1 - distanceSquared / radiusSquared) * scale * 1.8;
              const distance = Math.sqrt(distanceSquared) + 1;
              cursorX[index] += deltaX / distance * force;
              cursorY[index] += deltaY / distance * force;
            }
          }

          cursorX[index] *= 0.93;
          cursorY[index] *= 0.93;
          if (!still && Math.sin(time * 2.2 * speed[index] + phaseAlt[index] * 3) > 0.985) continue;
          context.rect(px, py, particleSize, particleSize);
        }
        context.fill();
      }
      context.globalAlpha = 1;
    };

    const animate = (timestamp: number) => {
      animationFrame = 0;
      if (reducedMotion || destroyed || !field || !inViewport || !pageVisible) return;
      draw(timestamp);
      animationFrame = window.requestAnimationFrame(animate);
    };

    const startAnimation = () => {
      if (reducedMotion || destroyed || !field || !inViewport || !pageVisible || animationFrame) return;
      animationFrame = window.requestAnimationFrame(animate);
    };

    const stopAnimation = () => {
      if (!animationFrame) return;
      window.cancelAnimationFrame(animationFrame);
      animationFrame = 0;
    };

    const renderForPreference = () => {
      reducedMotion = motionPreference.matches;
      stopAnimation();
      if (!field) return;
      if (reducedMotion) draw(0, true);
      else startAnimation();
    };

    const updatePageVisibility = () => {
      pageVisible = document.visibilityState === "visible";
      if (pageVisible) startAnimation();
      else stopAnimation();
    };

    const updateParticlePalette = () => {
      const computed = getComputedStyle(canvas);
      particleColor = computed.getPropertyValue("--particle-color").trim() || computed.color;
      const alphaScale = Number(computed.getPropertyValue("--particle-alpha-scale"));
      particleAlphaScale = Number.isFinite(alphaScale) && alphaScale > 0 ? alphaScale : 1;
    };

    const onPointerMove = (event: PointerEvent) => {
      const bounds = canvas.getBoundingClientRect();
      pointer.x = (event.clientX - bounds.left) * pixelRatio;
      pointer.y = (event.clientY - bounds.top) * pixelRatio;
    };
    const onPointerLeave = () => { pointer.x = -10000; pointer.y = -10000; };

    const observer = new ResizeObserver(resize);
    const visibilityObserver = new IntersectionObserver(([entry]) => {
      inViewport = entry.isIntersecting;
      if (inViewport) startAnimation();
      else stopAnimation();
    });
    const themeObserver = new MutationObserver(() => {
      updateParticlePalette();
      if (reducedMotion && field) draw(0, true);
    });
    observer.observe(canvas);
    visibilityObserver.observe(canvas);
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    resize();
    canvas.addEventListener("pointermove", onPointerMove, { passive: true });
    canvas.addEventListener("pointerleave", onPointerLeave, { passive: true });
    motionPreference.addEventListener("change", renderForPreference);
    document.addEventListener("visibilitychange", updatePageVisibility);

    const portrait = new Image();
    portrait.onload = () => {
      if (destroyed) return;
      const source = document.createElement("canvas");
      source.width = GRID_WIDTH;
      source.height = GRID_HEIGHT;
      const sourceContext = source.getContext("2d", { willReadFrequently: true });
      if (!sourceContext) return;
      sourceContext.drawImage(portrait, 0, 0, GRID_WIDTH, GRID_HEIGHT);
      const pixels = sourceContext.getImageData(0, 0, GRID_WIDTH, GRID_HEIGHT).data;
      const cumulative = new Float32Array(GRID_WIDTH * GRID_HEIGHT);
      let totalWeight = 0;
      for (let index = 0; index < cumulative.length; index += 1) {
        totalWeight += Math.pow(pixels[index * 4] / 255, 1.25) + 0.0004;
        cumulative[index] = totalWeight;
      }

      const count = Math.max(1000, Math.min(particleCount, window.innerWidth <= 800 ? 10000 : 24000));
      const x = new Float32Array(count);
      const y = new Float32Array(count);
      const dissolve = new Float32Array(count);
      const phase = new Float32Array(count);
      const phaseAlt = new Float32Array(count);
      const amplitude = new Float32Array(count);
      const speed = new Float32Array(count);
      const level = new Uint8Array(count);
      const cursorX = new Float32Array(count);
      const cursorY = new Float32Array(count);
      const noise = () => (Math.random() + Math.random() + Math.random() - 1.5) * 0.8;

      for (let index = 0; index < count; index += 1) {
        const target = Math.random() * totalWeight;
        let low = 0;
        let high = cumulative.length - 1;
        while (low < high) {
          const middle = (low + high) >> 1;
          if (cumulative[middle] < target) low = middle + 1;
          else high = middle;
        }

        const sourceX = low % GRID_WIDTH + Math.random();
        const sourceY = Math.floor(low / GRID_WIDTH) + Math.random();
        x[index] = sourceX + noise() * 0.35;
        y[index] = sourceY + noise() * 0.35;
        const rightSide = Math.max(0, sourceX / GRID_WIDTH - 0.5);
        dissolve[index] = Math.pow(Math.random(), 2) * (0.15 + rightSide * 3.2);
        phase[index] = Math.random() * Math.PI * 2;
        phaseAlt[index] = Math.random() * Math.PI * 2;
        amplitude[index] = 0.25 + Math.random() * 0.9;
        speed[index] = 0.3 + Math.random() * 1.2;
        level[index] = Math.floor(Math.random() * PARTICLE_LEVELS.length);
      }

      field = { x, y, dissolve, phase, phaseAlt, amplitude, speed, level, cursorX, cursorY };
      if (reducedMotion) draw(0, true);
      else startAnimation();
    };
    portrait.src = "/images/particle-portrait.png";

    return () => {
      destroyed = true;
      stopAnimation();
      observer.disconnect();
      visibilityObserver.disconnect();
      themeObserver.disconnect();
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerleave", onPointerLeave);
      motionPreference.removeEventListener("change", renderForPreference);
      document.removeEventListener("visibilitychange", updatePageVisibility);
      portrait.onload = null;
    };
  }, [particleCount]);

  return (
    <div
      className={`${styles.portrait} ${className ?? ""}`.trim()}
      role="img"
      aria-label="Animated particle portrait"
    >
      <canvas
        ref={canvasRef}
        className={styles.canvas}
        aria-hidden="true"
      />
    </div>
  );
}
