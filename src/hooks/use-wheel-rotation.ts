"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { MouseEvent, PointerEvent, RefObject } from "react";

interface Options {
  /** Degrees between keyboard/snapping positions. */
  step: number;
  reducedMotion: boolean;
  /** Presses inside this selector never start a drag (for example, the close button). */
  ignoreSelector?: string;
  /** Pointer travel in pixels before a press counts as a rotation drag. */
  dragThreshold?: number;
}

interface DragState {
  id: number;
  x: number;
  y: number;
  centerX: number;
  centerY: number;
  lastAngle: number;
  lastTime: number;
  travelled: number;
  startRotation: number;
  velocity: number;
}

/** Pointer rotation, bounded inertia, snapping, focus reveal, and drag-click suppression for a radial wheel. */
export function useWheelRotation(
  ref: RefObject<HTMLElement | null>,
  { step, reducedMotion, ignoreSelector, dragThreshold = 8 }: Options,
) {
  const [dragging, setDragging] = useState(false);
  const rotationRef = useRef(0);
  const drag = useRef<DragState | null>(null);
  const moved = useRef(false);
  const blockClick = useRef(false);
  const clickTimer = useRef<number | null>(null);

  // React owns the gesture boundaries. Intermediate angles only affect CSS.
  const setRotation = useCallback((value: number) => {
    rotationRef.current = value;
    ref.current?.style.setProperty("--rotation", `${value}deg`);
  }, [ref]);

  const onPointerDown = useCallback((e: PointerEvent<HTMLElement>) => {
    if (!e.isPrimary || e.button !== 0) return;
    if (ignoreSelector && e.target instanceof Element && e.target.closest(ignoreSelector)) return;
    const box = e.currentTarget.getBoundingClientRect();
    const centerX = box.left + box.width / 2;
    const centerY = box.top + box.height / 2;
    // Pick up an interrupted spin at its displayed angle, not its destination.
    const rotor = e.currentTarget.querySelector("[data-wheel-rotor]");
    const displayed = rotor ? parseFloat(getComputedStyle(rotor).rotate) : NaN;
    blockClick.current = false;
    moved.current = false;
    drag.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      centerX, centerY,
      lastAngle: Math.atan2(e.clientX - centerX, centerY - e.clientY) * 180 / Math.PI,
      lastTime: performance.now(),
      travelled: 0,
      startRotation: Number.isFinite(displayed) ? displayed : rotationRef.current,
      velocity: 0,
    };
  }, [ignoreSelector]);

  const onPointerMove = useCallback((e: PointerEvent<HTMLElement>) => {
    const current = drag.current;
    if (!current || e.pointerId !== current.id) return;

    if (!moved.current && Math.hypot(e.clientX - current.x, e.clientY - current.y) <= dragThreshold) return;
    if (!moved.current) {
      moved.current = true;
      setDragging(true);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // The pointer may already have been released by the browser.
      }
    }

    e.preventDefault();
    const angle = Math.atan2(e.clientX - current.centerX, current.centerY - e.clientY) * 180 / Math.PI;
    let delta = angle - current.lastAngle;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    const now = performance.now();
    const dt = Math.max(now - current.lastTime, 1);
    current.velocity = .6 * current.velocity + .4 * (delta / dt);
    current.lastTime = now;
    current.lastAngle = angle;
    current.travelled += delta;
    setRotation(current.startRotation + current.travelled);
  }, [dragThreshold, setRotation]);

  const endDrag = useCallback((e?: PointerEvent<HTMLElement>) => {
    const current = drag.current;
    if (!current || (e && e.pointerId !== current.id)) return;
    drag.current = null;
    if (moved.current) {
      const inertia = reducedMotion ? 0 : Math.max(-150, Math.min(150, current.velocity * 200));
      setRotation(Math.round((rotationRef.current + inertia) / step) * step);
      setDragging(false);
      blockClick.current = true;
      if (clickTimer.current !== null) window.clearTimeout(clickTimer.current);
      clickTimer.current = window.setTimeout(() => { blockClick.current = false; }, 70);
    }
  }, [reducedMotion, setRotation, step]);

  const onPointerUp = useCallback((e: PointerEvent<HTMLElement>) => endDrag(e), [endDrag]);
  const onPointerCancel = useCallback((e: PointerEvent<HTMLElement>) => endDrag(e), [endDrag]);
  const onLostPointerCapture = useCallback((e: PointerEvent<HTMLElement>) => endDrag(e), [endDrag]);

  const onClickCapture = useCallback((e: MouseEvent) => {
    if (blockClick.current) {
      e.preventDefault();
      e.stopPropagation();
    }
  }, []);

  const rotateBy = useCallback((delta: number) => setRotation(rotationRef.current + delta), [setRotation]);

  const cancelDrag = useCallback(() => {
    const pointerId = drag.current?.id;
    drag.current = null;
    setDragging(false);
    if (pointerId !== undefined && ref.current?.hasPointerCapture(pointerId)) {
      ref.current.releasePointerCapture(pointerId);
    }
  }, [ref]);

  const revealItem = useCallback((itemAngle: number, screenAngle = -45) => {
    const delta = ((((screenAngle - itemAngle - rotationRef.current) % 360) + 540) % 360) - 180;
    setRotation(rotationRef.current + delta);
  }, [setRotation]);

  useEffect(() => () => {
    if (clickTimer.current !== null) window.clearTimeout(clickTimer.current);
    const element = ref.current;
    const pointerId = drag.current?.id;
    if (element && pointerId !== undefined && element.hasPointerCapture(pointerId)) element.releasePointerCapture(pointerId);
  }, [ref]);

  return {
    dragging,
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel, onLostPointerCapture, onClickCapture },
    rotateBy,
    setRotation,
    cancelDrag,
    revealItem,
  };
}
