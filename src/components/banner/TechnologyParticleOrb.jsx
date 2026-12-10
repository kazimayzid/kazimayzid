"use client";

import { useEffect, useRef, useState } from "react";
import { heroOrbSkills } from "../../data/portfolio-skills";
import styles from "./TechnologyParticleOrb.module.css";

const skills = heroOrbSkills.filter((skill) => skill.title === "Js" || skill.title === "React");
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const easeOut = (value) => 1 - Math.pow(1 - value, 3);
const easeBack = (value) => {
  const constant = 1.70158;
  return 1 + (constant + 1) * Math.pow(value - 1, 3) + constant * Math.pow(value - 1, 2);
};

class Spring {
  constructor(stiffness, damping) {
    this.x = 0;
    this.v = 0;
    this.target = 0;
    this.stiffness = stiffness;
    this.damping = damping;
  }

  step(delta) {
    const acceleration = this.stiffness * (this.target - this.x) - this.damping * this.v;
    this.v += acceleration * delta;
    this.x += this.v * delta;
    return this.x;
  }
}

function sampleSkillLogo(src, count) {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => {
      const size = 256;
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = size;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      const points = new Float32Array(count * 2);
      if (!context) return resolve(points);

      const scale = Math.min(190 / image.naturalWidth, 190 / image.naturalHeight);
      const width = image.naturalWidth * scale;
      const height = image.naturalHeight * scale;
      context.drawImage(image, (size - width) / 2, (size - height) / 2, width, height);

      let pixels;
      try {
        pixels = context.getImageData(0, 0, size, size).data;
      } catch {
        return resolve(points);
      }
      const visible = [];
      for (let index = 0; index < size * size; index += 1) {
        if (pixels[index * 4 + 3] > 110) visible.push(index);
      }
      if (!visible.length) return resolve(points);

      for (let index = 0; index < count; index += 1) {
        const pixel = visible[Math.floor(Math.random() * visible.length)];
        points[index * 2] = ((pixel % size) - size / 2 + Math.random() - 0.5) / (size / 2);
        points[index * 2 + 1] = (Math.floor(pixel / size) - size / 2 + Math.random() - 0.5) / (size / 2);
      }
      resolve(points);
    };
    image.onerror = () => resolve(new Float32Array(count * 2));
    image.src = src;
  });
}

function createLogoShapes(count) {
  return Promise.all(skills.map((skill) => sampleSkillLogo(skill.icon.src, count)));
}

export default function TechnologyParticleOrb({ logo = "js", showToggle = true, className = "" }) {
  const canvasRef = useRef(null);
  const staticDrawRef = useRef(null);
  const morphTarget = useRef(logo === "react" ? 1 : 0);
  const [active, setActive] = useState(logo);

  useEffect(() => setActive(logo), [logo]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas && canvas.getContext("2d", { alpha: true });
    if (!canvas || !context) return undefined;

    const small = canvas.clientWidth < 700;
    const lowPower = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;
    const shellCount = small ? 12000 : lowPower ? 16000 : 24000;
    const dustCount = small ? 2200 : lowPower ? 3000 : 4200;
    const logoCount = 2600;
    const shellX = new Float32Array(shellCount);
    const shellY = new Float32Array(shellCount);
    const shellZ = new Float32Array(shellCount);
    const shellDepth = new Float32Array(shellCount);
    const shellPhase = new Float32Array(shellCount);
    const shellOffsetX = new Float32Array(shellCount);
    const shellOffsetY = new Float32Array(shellCount);
    const dustX = new Float32Array(dustCount);
    const dustY = new Float32Array(dustCount);
    const dustZ = new Float32Array(dustCount);
    const dustPhase = new Float32Array(dustCount);
    const dustOffsetX = new Float32Array(dustCount);
    const dustOffsetY = new Float32Array(dustCount);
    const logoRandom = new Float32Array(logoCount * 2);
    const logoPhase = new Float32Array(logoCount);
    const logoBrightness = new Float32Array(logoCount);
    const logoOffsetX = new Float32Array(logoCount);
    const logoOffsetY = new Float32Array(logoCount);
    let logoShapes = [new Float32Array(logoCount * 2), new Float32Array(logoCount * 2)];
    let logosReady = false;
    let disposed = false;

    for (let index = 0; index < shellCount; index += 1) {
      const y = 1 - (2 * (index + 0.5)) / shellCount;
      const ring = Math.sqrt(1 - y * y);
      const angle = index * 2.39996;
      const scale = 1 - Math.random() * 0.05;
      shellX[index] = Math.cos(angle) * ring * scale;
      shellY[index] = y * scale;
      shellZ[index] = Math.sin(angle) * ring * scale;
      shellDepth[index] = Math.random();
      shellPhase[index] = Math.random() * Math.PI * 2;
    }

    for (let index = 0; index < dustCount; index += 1) {
      const vertical = Math.random() * 2 - 1;
      const angle = Math.random() * Math.PI * 2;
      const ring = Math.sqrt(1 - vertical * vertical);
      const radius = 1.04 + Math.pow(Math.random(), 1.6) * 0.55;
      dustX[index] = Math.cos(angle) * ring * radius;
      dustY[index] = vertical * radius;
      dustZ[index] = Math.sin(angle) * ring * radius;
      dustPhase[index] = Math.random() * Math.PI * 2;
    }

    for (let index = 0; index < logoCount; index += 1) {
      logoRandom[index * 2] = Math.random() * 2 - 1;
      logoRandom[index * 2 + 1] = Math.random() * 2 - 1;
      logoPhase[index] = Math.random();
      logoBrightness[index] = 0.55 + Math.random() * 0.45;
    }

    const hover = new Spring(180, 16);
    const squeeze = new Spring(260, 11);
    const morph = new Spring(55, 9);
    const throwX = new Spring(90, 9);
    const throwY = new Spring(90, 9);
    morph.x = morph.target = morphTarget.current;

    let pointerX = -999;
    let pointerY = -999;
    let pointerDown = false;
    let spin = 0;
    let spinVelocity = 0;
    let elapsed = 0;
    let startTime = performance.now() - 10000;
    let lastFrame = performance.now();
    let visible = false;
    let downX = 0;
    let downY = 0;
    let velocityX = 0;
    let velocityY = 0;
    let lastX = 0;
    let lastY = 0;
    let lastPointerTime = 0;
    let size = 0;
    let pixelWidth = 0;
    let imageData = null;
    let buffer = null;
    let animationFrame = 0;
    let reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    const resize = () => {
      size = canvas.clientWidth;
      if (!size) return;
      const dpr = Math.min(window.devicePixelRatio || 1, small ? 1.15 : 1.5);
      pixelWidth = Math.round(size * dpr);
      canvas.width = canvas.height = pixelWidth;
      imageData = context.createImageData(pixelWidth, pixelWidth);
      buffer = imageData.data;
      if (reducedMotion.matches && logosReady) drawStatic();
    };

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);

    const localPointer = (event) => {
      const bounds = canvas.getBoundingClientRect();
      return [event.clientX - bounds.left, event.clientY - bounds.top];
    };
    const onEnter = () => { hover.target = 1; };
    const onLeave = () => {
      hover.target = 0;
      if (!pointerDown) pointerX = pointerY = -999;
    };
    const onMove = (event) => {
      [pointerX, pointerY] = localPointer(event);
      if (!pointerDown) return;
      const radius = size * 0.34;
      const now = performance.now();
      const delta = Math.max(now - lastPointerTime, 1);
      throwX.x = clamp(event.clientX - downX, -radius * 1.1, radius * 1.1);
      throwY.x = clamp(event.clientY - downY, -radius * 1.1, radius * 1.1);
      throwX.v = throwY.v = 0;
      velocityX = ((event.clientX - lastX) / delta) * 1000;
      velocityY = ((event.clientY - lastY) / delta) * 1000;
      lastX = event.clientX;
      lastY = event.clientY;
      lastPointerTime = now;
    };
    const onDown = (event) => {
      pointerDown = true;
      canvas.setPointerCapture(event.pointerId);
      canvas.classList.add(styles.drag);
      squeeze.target = 1;
      downX = event.clientX - throwX.x;
      downY = event.clientY - throwY.x;
      lastX = event.clientX;
      lastY = event.clientY;
      lastPointerTime = performance.now();
      velocityX = velocityY = 0;
    };
    const onUp = () => {
      if (!pointerDown) return;
      pointerDown = false;
      canvas.classList.remove(styles.drag);
      squeeze.target = 0;
      throwX.target = throwY.target = 0;
      throwX.v = velocityX * 0.7;
      throwY.v = velocityY * 0.7;
      spinVelocity += clamp(velocityX * 0.0016, -6, 6);
    };

    let pixelScale = 1;
    let pointerPixelX = 0;
    let pointerPixelY = 0;
    let repulsionRadius = 0;
    const plot = (x, y, red, green, blue, alpha, enlarged) => {
      const ix = x | 0;
      const iy = y | 0;
      if (ix < 0 || iy < 0 || ix >= pixelWidth - 1 || iy >= pixelWidth - 1) return;
      const index = (iy * pixelWidth + ix) * 4;
      buffer[index] += red;
      buffer[index + 1] += green;
      buffer[index + 2] += blue;
      buffer[index + 3] += alpha;
      if (!enlarged) return;
      buffer[index + 4] += red * 0.6;
      buffer[index + 5] += green * 0.6;
      buffer[index + 6] += blue * 0.6;
      buffer[index + 7] += alpha * 0.6;
      const below = index + pixelWidth * 4;
      buffer[below] += red * 0.6;
      buffer[below + 1] += green * 0.6;
      buffer[below + 2] += blue * 0.6;
      buffer[below + 3] += alpha * 0.6;
    };
    const repel = (offsetX, offsetY, index, x, y) => {
      const dx = x - pointerPixelX;
      const dy = y - pointerPixelY;
      const distanceSquared = dx * dx + dy * dy;
      if (distanceSquared < repulsionRadius * repulsionRadius && distanceSquared > 1) {
        const distance = Math.sqrt(distanceSquared);
        const force = (repulsionRadius - distance) / repulsionRadius;
        offsetX[index] += (dx / distance) * force * 5;
        offsetY[index] += (dy / distance) * force * 5;
      }
      offsetX[index] *= 0.92;
      offsetY[index] *= 0.92;
    };

    const draw = (now) => {
      if (!pixelWidth || !buffer || !logosReady) return;
      const delta = Math.min((now - lastFrame) / 1000, 0.033);
      lastFrame = now;
      elapsed += delta;
      const entrance = clamp((now - startTime) / 2200, 0, 1);
      const settledEntrance = easeBack(clamp((entrance - 0.4) / 0.6, 0, 1));
      morph.target = morphTarget.current;
      const hoverValue = hover.step(delta);
      const squeezeValue = squeeze.step(delta);
      const morphValue = morph.step(delta);
      if (!pointerDown) {
        throwX.step(delta);
        throwY.step(delta);
      }
      spin += spinVelocity * delta;
      spinVelocity *= Math.exp(-1.6 * delta);

      pixelScale = pixelWidth / size;
      const center = pixelWidth / 2;
      const radius = pixelWidth * 0.34 * (1 + 0.035 * hoverValue);
      const yaw = elapsed * 0.28 + Math.sin(elapsed * 0.6) * 0.18 + spin;
      const pitch = 0.25 + Math.sin(elapsed * 0.45) * 0.08;
      const cosYaw = Math.cos(yaw);
      const sinYaw = Math.sin(yaw);
      const cosPitch = Math.cos(pitch);
      const sinPitch = Math.sin(pitch);
      const squeezeX = 1 + 0.09 * squeezeValue;
      const squeezeY = 1 - 0.14 * squeezeValue;
      const centerX = center + throwX.x * pixelScale;
      const centerY = center + throwY.x * pixelScale;
      pointerPixelX = pointerX * pixelScale;
      pointerPixelY = pointerY * pixelScale;
      repulsionRadius = 130 * pixelScale;
      buffer.fill(0);

      const dustAngle = elapsed * 0.06;
      const dustCos = Math.cos(dustAngle);
      const dustSin = Math.sin(dustAngle);
      for (let index = 0; index < dustCount; index += 1) {
        const x = dustX[index] * dustCos + dustZ[index] * dustSin;
        const z = -dustX[index] * dustSin + dustZ[index] * dustCos;
        const y = dustY[index] * cosPitch - z * sinPitch;
        const pointX = centerX + x * radius * squeezeX;
        const pointY = centerY + y * radius * squeezeY;
        repel(dustOffsetX, dustOffsetY, index, pointX, pointY);
        const alpha = (0.2 + 0.1 * Math.sin(elapsed * 1.5 + dustPhase[index])) * entrance * (1 + 0.8 * hoverValue);
        plot(pointX + dustOffsetX[index], pointY + dustOffsetY[index], 90 * alpha, 170 * alpha, 185 * alpha, 80 * alpha, false);
      }

      for (let index = 0; index < shellCount; index += 1) {
        const emergence = easeOut(clamp((entrance - shellDepth[index] * 0.5) / 0.5, 0, 1));
        const expand = 1 + (1 - emergence) * 2.2;
        const angle = (1 - emergence) * 1.6;
        const cosAngle = Math.cos(angle);
        const sinAngle = Math.sin(angle);
        const rotatedX = shellX[index] * cosAngle + shellZ[index] * sinAngle;
        const rotatedZ = -shellX[index] * sinAngle + shellZ[index] * cosAngle;
        const x = rotatedX * cosYaw + rotatedZ * sinYaw;
        const z = -rotatedX * sinYaw + rotatedZ * cosYaw;
        const y = shellY[index] * cosPitch - z * sinPitch;
        const depthZ = shellY[index] * sinPitch + z * cosPitch;
        const particleRadius = radius * expand * (1 + 0.02 * Math.sin(elapsed * 1.1 + shellPhase[index]));
        const perspective = 1 + 0.15 * depthZ;
        const pointX = centerX + x * particleRadius * perspective * squeezeX;
        const pointY = centerY + y * particleRadius * perspective * squeezeY;
        repel(shellOffsetX, shellOffsetY, index, pointX, pointY);
        const light = Math.max(0, x * -0.68 + y * -0.66 + depthZ * 0.18);
        const alpha = (0.3 + 0.8 * Math.pow(light, 1.4)) * (depthZ > 0 ? 1 : 0.7) * emergence * (1 + 0.6 * hoverValue);
        plot(pointX + shellOffsetX[index], pointY + shellOffsetY[index], (40 + 215 * light) * alpha, (150 + 86 * light) * alpha, (170 + 58 * light) * alpha, 150 * alpha, light > 0.55);
      }

      const logoScale = radius * 0.55 * settledEntrance * (1 + 0.03 * hoverValue) * (1 - 0.06 * squeezeValue);
      const sway = Math.sin(elapsed * 0.8) * 0.5;
      const cosSway = Math.cos(sway);
      const sinSway = Math.sin(sway);
      const roll = Math.sin(elapsed * 0.6) * 0.06;
      const cosRoll = Math.cos(roll);
      const sinRoll = Math.sin(roll);
      const burst = Math.sin(Math.PI * clamp(morphValue, 0, 1));
      const bob = Math.sin(elapsed * 1.1) * 0.05;
      const red = 247 + (70 - 247) * morphValue;
      const green = 214 + (205 - 214) * morphValue;
      const blue = 40 + (225 - 40) * morphValue;

      for (let index = 0; index < logoCount; index += 1) {
        let x = logoShapes[0][index * 2] * (1 - morphValue) + logoShapes[1][index * 2] * morphValue + logoRandom[index * 2] * burst * 0.5;
        let y = logoShapes[0][index * 2 + 1] * (1 - morphValue) + logoShapes[1][index * 2 + 1] * morphValue + logoRandom[index * 2 + 1] * burst * 0.5;
        const emergence = easeOut(clamp(settledEntrance * 1.25 - logoPhase[index] * 0.45, 0, 1));
        const scatter = (1 - emergence) * 1.6;
        x += logoRandom[index * 2] * scatter;
        y += logoRandom[index * 2 + 1] * scatter;
        const rolledX = x * cosRoll - y * sinRoll;
        const rolledY = x * sinRoll + y * cosRoll;
        const rotatedX = rolledX * cosSway;
        const rotatedZ = rolledX * sinSway;
        const perspective = 1 + 0.25 * rotatedZ;
        const pointX = centerX + rotatedX * logoScale * perspective * squeezeX + Math.sin(elapsed * 3 + logoPhase[index] * 40) * 0.5 * pixelScale;
        const pointY = centerY + (rolledY + bob) * logoScale * perspective * squeezeY + Math.cos(elapsed * 2.6 + logoPhase[index] * 30) * 0.5 * pixelScale;
        repel(logoOffsetX, logoOffsetY, index, pointX, pointY);
        const alpha = (0.5 + 0.4 * Math.sin(elapsed * 2 + logoPhase[index] * 30)) * logoBrightness[index] * emergence * (1 + 0.5 * hoverValue);
        plot(pointX + logoOffsetX[index], pointY + logoOffsetY[index], red * alpha, green * alpha, blue * alpha, 190 * alpha, true);
      }

      context.putImageData(imageData, 0, 0);
    };

    const drawStatic = () => {
      lastFrame = performance.now();
      startTime = lastFrame - 10000;
      elapsed = 0;
      hover.x = hover.v = 0;
      squeeze.x = squeeze.v = 0;
      morph.x = morph.target = morphTarget.current;
      throwX.x = throwX.v = throwX.target = 0;
      throwY.x = throwY.v = throwY.target = 0;
      draw(lastFrame);
    };
    staticDrawRef.current = drawStatic;

    const animate = (now) => {
      if (!logosReady || !visible || document.visibilityState !== "visible" || reducedMotion.matches) {
        animationFrame = 0;
        return;
      }
      draw(now);
      animationFrame = window.requestAnimationFrame(animate);
    };
    const syncAnimation = () => {
      if (logosReady && visible && document.visibilityState === "visible" && !reducedMotion.matches) {
        if (!animationFrame) animationFrame = window.requestAnimationFrame(animate);
      } else {
        window.cancelAnimationFrame(animationFrame);
        animationFrame = 0;
        if (reducedMotion.matches && logosReady) drawStatic();
      }
    };

    const onMotionChange = () => syncAnimation();
    const onVisibilityChange = () => syncAnimation();
    const onIntersection = (entries) => {
      visible = entries[0].isIntersecting;
      syncAnimation();
    };

    const intersectionObserver = new IntersectionObserver(onIntersection);
    intersectionObserver.observe(canvas);
    resize();
    canvas.addEventListener("pointerenter", onEnter);
    canvas.addEventListener("pointerleave", onLeave);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
    reducedMotion.addEventListener("change", onMotionChange);
    document.addEventListener("visibilitychange", onVisibilityChange);
    syncAnimation();
    createLogoShapes(logoCount).then((shapes) => {
      if (disposed) return;
      logoShapes = shapes;
      logosReady = true;
      syncAnimation();
    });

    return () => {
      disposed = true;
      window.cancelAnimationFrame(animationFrame);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      reducedMotion.removeEventListener("change", onMotionChange);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      canvas.removeEventListener("pointerenter", onEnter);
      canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      staticDrawRef.current = null;
    };
  }, []);

  useEffect(() => {
    morphTarget.current = active === "react" ? 1 : 0;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) staticDrawRef.current?.();
  }, [active]);

  const selectSkill = (skill) => setActive(skill.title === "React" ? "react" : "js");

  return (
    <div className={styles.visualGroup + " " + className}>
      <div className={styles.stage}>
        <canvas
          ref={canvasRef}
          className={styles.canvas}
          role="img"
          aria-label="Interactive particle orb forming a technology logo. Hover, press, or drag to move it."
        />
      </div>
      {showToggle && skills.length > 1 && (
        <div className={styles.selectors} role="group" aria-label="Choose a featured technology">
          {skills.map((skill) => (
            <button
              key={skill.title}
              type="button"
              className={styles.selector}
              aria-pressed={(skill.title === "React") === (active === "react")}
              onClick={() => selectSkill(skill)}
            >
              {skill.title}
            </button>
          ))}
        </div>
      )}
      <p className={styles.dragHint} aria-hidden="true">HOVER · PRESS · THROW</p>
    </div>
  );
}
