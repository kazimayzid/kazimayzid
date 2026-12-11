"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { MouseEvent, PointerEvent, RefObject } from "react";

interface Options {
  /** Degrees between keyboard/snapping positions. */
  step: number;
  /** Starting rotation in degrees. */
  initial?: number;
  /** Presses inside this selector never start a drag (for example, the close button). */
  ignoreSelector?: string;
  /** Pointer travel in pixels before a press counts as a rotation drag. */
  dragThreshold?: number;
}

interface DragState {
  id: number;
  x: number;
  y: number;
  lastAngle: number;
  lastTime: number;
  travelled: number;
  startRotation: number;
  velocity: number;
}

/** Pointer rotation, bounded inertia, snapping, focus reveal, and drag-click suppression for a radial wheel. */
export function useWheelRotation(
  ref: RefObject<HTMLElement | null>,
  { step, initial = 0, ignoreSelector, dragThreshold = 8 }: Options,
) {
  const [rotation, setRotationState] = useState(initial);
  const [snapping, setSnapping] = useState(true);
  const [dragging, setDragging] = useState(false);
  const rotationRef = useRef(initial);
  const drag = useRef<DragState | null>(null);
  const moved = useRef(false);
  const blockClick = useRef(false);
  const clickTimer = useRef<number | null>(null);

  const setRotation = useCallback((value: number, snap: boolean) => {
    rotationRef.current = value;
    setSnapping(snap);
    setRotationState(value);
  }, []);

  const angleOf = useCallback((e: PointerEvent) => {
    const box = ref.current?.getBoundingClientRect();
    if (!box) return 0;
    const dx = e.clientX - (box.left + box.width / 2);
    const dy = e.clientY - (box.top + box.height / 2);
    return (Math.atan2(dx, -dy) * 180) / Math.PI;
  }, [ref]);

  const onPointerDown = useCallback((e: PointerEvent<HTMLElement>) => {
    if (ignoreSelector && e.target instanceof Element && e.target.closest(ignoreSelector)) return;
    moved.current = false;
    drag.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      lastAngle: angleOf(e),
      lastTime: performance.now(),
      travelled: 0,
      startRotation: rotationRef.current,
      velocity: 0,
    };
  }, [angleOf, ignoreSelector]);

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
    const angle = angleOf(e);
    let delta = angle - current.lastAngle;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    const now = performance.now();
    const dt = Math.max(now - current.lastTime, 1);
    current.velocity = .6 * current.velocity + .4 * (delta / dt);
    current.lastTime = now;
    current.lastAngle = angle;
    current.travelled += delta;
    setRotation(current.startRotation + current.travelled, false);
  }, [angleOf, dragThreshold, setRotation]);

  const endDrag = useCallback((e?: PointerEvent<HTMLElement>) => {
    const current = drag.current;
    if (!current || (e && e.pointerId !== current.id)) return;
    drag.current = null;
    if (moved.current) {
      const inertia = Math.max(-150, Math.min(150, current.velocity * 200));
      setRotation(Math.round((rotationRef.current + inertia) / step) * step, true);
      setDragging(false);
      blockClick.current = true;
      if (clickTimer.current !== null) window.clearTimeout(clickTimer.current);
      clickTimer.current = window.setTimeout(() => { blockClick.current = false; }, 70);
    }
  }, [setRotation, step]);

  const onPointerUp = useCallback((e: PointerEvent<HTMLElement>) => endDrag(e), [endDrag]);
  const onPointerCancel = useCallback((e: PointerEvent<HTMLElement>) => endDrag(e), [endDrag]);
  const onLostPointerCapture = useCallback((e: PointerEvent<HTMLElement>) => endDrag(e), [endDrag]);

  const onClickCapture = useCallback((e: MouseEvent) => {
    if (blockClick.current) {
      e.preventDefault();
      e.stopPropagation();
    }
  }, []);

  const rotateBy = useCallback((delta: number) => setRotation(rotationRef.current + delta, true), [setRotation]);

  const setRotationTo = useCallback((value: number, snap = true) => setRotation(value, snap), [setRotation]);

  const revealItem = useCallback((itemAngle: number, screenAngle = -45) => {
    const delta = ((((screenAngle - itemAngle - rotationRef.current) % 360) + 540) % 360) - 180;
    setRotation(rotationRef.current + delta, true);
  }, [setRotation]);

  const spinIn = useCallback((from = 120) => {
    const base = rotationRef.current;
    setRotation(base - from, false);
    requestAnimationFrame(() => requestAnimationFrame(() => setRotation(base, true)));
  }, [setRotation]);

  useEffect(() => () => {
    if (clickTimer.current !== null) window.clearTimeout(clickTimer.current);
    const element = ref.current;
    const pointerId = drag.current?.id;
    if (element && pointerId !== undefined && element.hasPointerCapture(pointerId)) element.releasePointerCapture(pointerId);
  }, [ref]);

  return {
    rotation,
    snapping,
    dragging,
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel, onLostPointerCapture, onClickCapture },
    rotateBy,
    setRotationTo,
    revealItem,
    spinIn,
  };
}
