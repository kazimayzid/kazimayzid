"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from "react";
import { X } from "lucide-react";
import type { PublicNavigationItem } from "@/data/public-navigation";
import ThemeToggle from "@/components/navbar/ThemeToggle";
import styles from "@/components/navbar/PublicMobileRadialNavigation.module.css";
import { useWheelRotation } from "@/hooks/use-wheel-rotation";

const WHEEL_ID = "public-mobile-wheel";
const POSITION_STORAGE_KEY = "portfolio-mobile-wheel-position-v1";
const STEP = 45;
const DRAG_THRESHOLD = 8;
const TRIGGER_DRAG_THRESHOLD = 6;
const TRIGGER_SIZE = 60;
const TRIGGER_MARGIN = 16;

type TriggerSide = "left" | "right";
type SavedTriggerPosition = { side: TriggerSide; y: number };
type TriggerPoint = { x: number; y: number };
type TriggerPointer = { id: number; startX: number; startY: number; startLeft: number; startTop: number; left: number; top: number; moved: boolean };
type SafeArea = { top: number; right: number; bottom: number; left: number };
type WheelLayout = { anchorX: number; anchorY: number; startAngle: number };

const WHEEL_SIZE = 300;
const WHEEL_RADIUS = 118;
const WHEEL_ARC_SPAN = 180;

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(value, max));
}

function isSavedTriggerPosition(value: unknown): value is SavedTriggerPosition {
  if (!value || typeof value !== "object") return false;
  const saved = value as Record<string, unknown>;
  return (saved.side === "left" || saved.side === "right") &&
    typeof saved.y === "number" && Number.isFinite(saved.y) && saved.y >= 0 && saved.y <= 1;
}

function triggerTopFromRatio(ratio: number, height: number) {
  return clamp(TRIGGER_MARGIN + ratio * Math.max(0, height - TRIGGER_SIZE - TRIGGER_MARGIN * 2), TRIGGER_MARGIN, Math.max(TRIGGER_MARGIN, height - TRIGGER_SIZE - TRIGGER_MARGIN));
}

function getClampedTriggerAnchor(left: number, top: number, viewport: { width: number; height: number }, safe: SafeArea): TriggerPoint {
  const x = clamp(left, safe.left + 8, Math.max(safe.left + 8, viewport.width - safe.right - TRIGGER_SIZE - 8));
  const y = clamp(top, safe.top + 8, Math.max(safe.top + 8, viewport.height - safe.bottom - TRIGGER_SIZE - 8));
  return { x: x + TRIGGER_SIZE / 2, y: y + TRIGGER_SIZE / 2 };
}

function getWheelLayout(anchor: TriggerPoint, side: TriggerSide): WheelLayout {
  const centerAngle = side === "right" ? 270 : 90;
  return {
    anchorX: anchor.x,
    anchorY: anchor.y,
    startAngle: centerAngle - WHEEL_ARC_SPAN / 2,
  };
}

export default function PublicMobileRadialNavigation({
  links,
  activeId,
  onNavigate,
}: {
  links: readonly PublicNavigationItem[];
  activeId: string;
  onNavigate: (id: string) => void;
}) {
  const reduceMotion = useReducedMotion() ?? false;
  const [isMobile, setIsMobile] = useState(false);
  const [portalReady, setPortalReady] = useState(false);
  const [open, setOpen] = useState(false);
  const [side, setSide] = useState<TriggerSide>("right");
  const [yRatio, setYRatio] = useState(1);
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const [safeArea, setSafeArea] = useState<SafeArea>({ top: 0, right: 0, bottom: 0, left: 0 });
  const [wheelAnchor, setWheelAnchor] = useState<TriggerPoint | null>(null);
  const [dragPoint, setDragPoint] = useState<TriggerPoint | null>(null);
  const [triggerDragging, setTriggerDragging] = useState(false);
  const [triggerSnapping, setTriggerSnapping] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const wheelRef = useRef<HTMLDivElement>(null);
  const triggerPointerRef = useRef<TriggerPointer | null>(null);
  const suppressTriggerClickRef = useRef(false);
  const triggerTimerRef = useRef<number | null>(null);
  const clickTimerRef = useRef<number | null>(null);
  const triggerTop = dragPoint?.y ?? triggerTopFromRatio(yRatio, viewport.height);
  const triggerLeft = dragPoint?.x ?? (side === "left"
    ? TRIGGER_MARGIN
    : Math.max(TRIGGER_MARGIN, viewport.width - TRIGGER_SIZE - TRIGGER_MARGIN));
  const expectedAnchor = getClampedTriggerAnchor(triggerLeft, triggerTop, viewport, safeArea);
  const anchor = wheelAnchor ?? expectedAnchor;
  const wheelLayout = getWheelLayout(anchor, side);
  const revealAngle = wheelLayout.startAngle + WHEEL_ARC_SPAN / 2;
  const hintLeft = clamp(anchor.x - WHEEL_SIZE / 2, safeArea.left + 8, Math.max(safeArea.left + 8, viewport.width - safeArea.right - 140));
  const hintTop = clamp(anchor.y - WHEEL_SIZE / 2 - 22, safeArea.top + 8, Math.max(safeArea.top + 8, viewport.height - safeArea.bottom - 18));
  const { rotation, snapping, dragging, handlers, rotateBy, revealItem, spinIn, setRotationTo } = useWheelRotation(wheelRef, {
    step: STEP,
    initial: -90,
    ignoreSelector: "[data-wheel-hub]",
    dragThreshold: 8,
  });

  const closeWheel = useCallback((restoreFocus = true) => {
    setOpen(false);
    if (restoreFocus && isMobile) requestAnimationFrame(() => triggerRef.current?.focus());
  }, [isMobile]);

  const openWheel = useCallback(() => {
    const rect = triggerRef.current?.getBoundingClientRect();
    const anchor = rect
      ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
      : getClampedTriggerAnchor(triggerLeft, triggerTop, viewport, safeArea);
    const layout = getWheelLayout(anchor, side);
    setWheelAnchor(anchor);
    if (reduceMotion) setRotationTo(layout.startAngle, true);
    else {
      setRotationTo(layout.startAngle, false);
      spinIn();
    }
    setOpen(true);
  }, [links.length, reduceMotion, safeArea, setRotationTo, side, spinIn, triggerLeft, triggerTop, viewport]);

  const handleTriggerPointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (open || event.button !== 0) return;
    triggerPointerRef.current = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startLeft: triggerLeft,
      startTop: triggerTop,
      left: triggerLeft,
      top: triggerTop,
      moved: false,
    };
    setTriggerSnapping(false);
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // The pointer may have been released by the browser before capture.
    }
  };

  const handleTriggerPointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const track = triggerPointerRef.current;
    if (!track || track.id !== event.pointerId || open) return;
    const deltaX = event.clientX - track.startX;
    const deltaY = event.clientY - track.startY;
    if (!track.moved && Math.hypot(deltaX, deltaY) <= TRIGGER_DRAG_THRESHOLD) return;
    track.moved = true;
    event.preventDefault();
    track.left = clamp(track.startLeft + deltaX, TRIGGER_MARGIN, Math.max(TRIGGER_MARGIN, viewport.width - TRIGGER_SIZE - TRIGGER_MARGIN));
    track.top = clamp(track.startTop + deltaY, TRIGGER_MARGIN, Math.max(TRIGGER_MARGIN, viewport.height - TRIGGER_SIZE - TRIGGER_MARGIN));
    setTriggerDragging(true);
    setDragPoint({ x: track.left, y: track.top });
  };

  const finishTriggerPointer = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const track = triggerPointerRef.current;
    if (!track || track.id !== event.pointerId) return;
    triggerPointerRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    if (!track.moved) return;

    const nextSide: TriggerSide = track.left + TRIGGER_SIZE / 2 < viewport.width / 2 ? "left" : "right";
    const availableHeight = Math.max(1, viewport.height - TRIGGER_SIZE - TRIGGER_MARGIN * 2);
    const nextY = clamp((track.top - TRIGGER_MARGIN) / availableHeight, 0, 1);
    const savedPosition = { side: nextSide, y: nextY };
    setSide(nextSide);
    setYRatio(nextY);
    setDragPoint(null);
    setTriggerDragging(false);
    setTriggerSnapping(true);
    try {
      window.localStorage.setItem(POSITION_STORAGE_KEY, JSON.stringify(savedPosition));
    } catch {
      // Keep the snapped position for this page session if storage is unavailable.
    }
    suppressTriggerClickRef.current = true;
    if (clickTimerRef.current !== null) window.clearTimeout(clickTimerRef.current);
    clickTimerRef.current = window.setTimeout(() => { suppressTriggerClickRef.current = false; }, 120);
    if (triggerTimerRef.current !== null) window.clearTimeout(triggerTimerRef.current);
    triggerTimerRef.current = window.setTimeout(() => setTriggerSnapping(false), 320);
  };

  const handleTriggerClick = (event: ReactMouseEvent<HTMLButtonElement>) => {
    if (suppressTriggerClickRef.current) {
      event.preventDefault();
      event.stopPropagation();
      suppressTriggerClickRef.current = false;
      return;
    }
    openWheel();
  };

  useEffect(() => {
    setPortalReady(true);
    const breakpoint = window.matchMedia("(max-width: 700px)");
    const safeAreaProbe = document.createElement("div");
    safeAreaProbe.style.position = "fixed";
    safeAreaProbe.style.visibility = "hidden";
    safeAreaProbe.style.pointerEvents = "none";
    safeAreaProbe.style.paddingTop = "env(safe-area-inset-top, 0px)";
    safeAreaProbe.style.paddingRight = "env(safe-area-inset-right, 0px)";
    safeAreaProbe.style.paddingBottom = "env(safe-area-inset-bottom, 0px)";
    safeAreaProbe.style.paddingLeft = "env(safe-area-inset-left, 0px)";
    document.body.append(safeAreaProbe);
    const readSafeArea = (): SafeArea => {
      const style = window.getComputedStyle(safeAreaProbe);
      return {
        top: Number.parseFloat(style.paddingTop) || 0,
        right: Number.parseFloat(style.paddingRight) || 0,
        bottom: Number.parseFloat(style.paddingBottom) || 0,
        left: Number.parseFloat(style.paddingLeft) || 0,
      };
    };
    const updateViewport = () => {
      setIsMobile(breakpoint.matches);
      setViewport({ width: window.innerWidth, height: window.visualViewport?.height ?? window.innerHeight });
      setSafeArea(readSafeArea());
    };
    updateViewport();
    try {
      const saved: unknown = JSON.parse(window.localStorage.getItem(POSITION_STORAGE_KEY) ?? "null");
      if (isSavedTriggerPosition(saved)) {
        setSide(saved.side);
        setYRatio(saved.y);
      }
    } catch {
      // Invalid or unavailable storage keeps the default bottom-right placement.
    }
    breakpoint.addEventListener("change", updateViewport);
    window.addEventListener("resize", updateViewport, { passive: true });
    window.addEventListener("orientationchange", updateViewport, { passive: true });
    window.visualViewport?.addEventListener("resize", updateViewport, { passive: true });
    return () => {
      breakpoint.removeEventListener("change", updateViewport);
      window.removeEventListener("resize", updateViewport);
      window.removeEventListener("orientationchange", updateViewport);
      window.visualViewport?.removeEventListener("resize", updateViewport);
      safeAreaProbe.remove();
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const syncWheelAnchor = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const nextAnchor = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      setWheelAnchor(nextAnchor);
    };
    syncWheelAnchor();
  }, [open, safeArea, triggerLeft, triggerTop, viewport]);

  useEffect(() => () => {
    if (clickTimerRef.current !== null) window.clearTimeout(clickTimerRef.current);
    if (triggerTimerRef.current !== null) window.clearTimeout(triggerTimerRef.current);
    const trigger = triggerRef.current;
    const pointerId = triggerPointerRef.current?.id;
    if (trigger && pointerId !== undefined && trigger.hasPointerCapture(pointerId)) trigger.releasePointerCapture(pointerId);
  }, []);

  useEffect(() => {
    if (!isMobile) {
      setOpen(false);
    }
  }, [isMobile]);

  useEffect(() => {
    if (!portalReady || !isMobile) return;
    const root = rootRef.current;
    const publicSite = document.querySelector(".portfolio-site");
    if (!root || !publicSite) return;
    const tokenNames = [
      "--page-background", "--elevated-background", "--text", "--secondary-text", "--mute",
      "--accent", "--accent-strong", "--line", "--surface-control", "--glass-surface",
      "--glass-border", "--card-surface", "--hover-surface", "--active-surface",
      "--shadow-surface", "--focus-ring", "--radius-card", "--radius-button", "--font-outfit",
    ];
    const syncThemeTokens = () => {
      const computed = window.getComputedStyle(publicSite);
      for (const token of tokenNames) root.style.setProperty(token, computed.getPropertyValue(token).trim());
    };
    syncThemeTokens();
    const observer = new MutationObserver(syncThemeTokens);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  }, [isMobile, portalReady]);

  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => closeRef.current?.focus());
    const bodyOverflow = document.body.style.overflow;
    const publicSite = document.querySelector<HTMLElement>(".portfolio-site");
    const siteWasInert = publicSite?.inert ?? false;
    document.body.style.overflow = "hidden";
    if (publicSite) publicSite.inert = true;
    return () => {
      cancelAnimationFrame(frame);
      document.body.style.overflow = bodyOverflow;
      if (publicSite) publicSite.inert = siteWasInert;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeWheel(true);
        return;
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        rotateBy(-STEP);
        return;
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        rotateBy(STEP);
        return;
      }
      if (event.key !== "Tab" || !wheelRef.current) return;
      const focusable = Array.from(wheelRef.current.querySelectorAll<HTMLElement>("[data-wheel-focusable='true']"));
      if (!focusable.length) return;
      const current = focusable.indexOf(document.activeElement as HTMLElement);
      const next = event.shiftKey
        ? (current <= 0 ? focusable.length - 1 : current - 1)
        : (current < 0 || current === focusable.length - 1 ? 0 : current + 1);
      event.preventDefault();
      focusable[next]?.focus();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [closeWheel, open, rotateBy]);

  const handleKeyDownCapture = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      closeWheel(true);
    }
  };

  if (!portalReady || !isMobile) return null;

  return createPortal(
    <>
      <div className={styles.themeControl} aria-hidden={open} inert={open}><ThemeToggle /></div>
      <div ref={rootRef} className={styles.root} data-open={open}>
      <AnimatePresence>
        {open && <motion.button
          type="button"
          className={styles.scrim}
          aria-label="Close site navigation"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduceMotion ? 0.01 : 0.35 }}
          onClick={() => closeWheel(true)}
        />}
      </AnimatePresence>
      <button
        ref={triggerRef}
        type="button"
        className={styles.trigger}
        data-dragging={triggerDragging}
        data-snapping={triggerSnapping}
        style={{ "--trigger-left": `${triggerLeft}px`, "--trigger-top": `${triggerTop}px` } as CSSProperties}
        aria-label="Open site navigation or drag to reposition"
        aria-expanded={open}
        aria-controls={WHEEL_ID}
        aria-hidden={open}
        tabIndex={open ? -1 : 0}
        onPointerDown={handleTriggerPointerDown}
        onPointerMove={handleTriggerPointerMove}
        onPointerUp={finishTriggerPointer}
        onPointerCancel={finishTriggerPointer}
        onLostPointerCapture={finishTriggerPointer}
        onClick={handleTriggerClick}
      >
        <span className={styles.triggerPulse} aria-hidden="true" />
        <svg viewBox="0 0 40 40" className={styles.triggerCore} aria-hidden="true">
          <g className={styles.triggerOrbit}>
            <circle cx="20" cy="20" r="17" />
          </g>
          <circle className={styles.triggerInnerRing} cx="20" cy="20" r="9" />
          <circle className={styles.triggerCenter} cx="20" cy="20" r="4" />
        </svg>
      </button>
      <div className={styles.wheelClip} data-open={open}>
        <div
          ref={wheelRef}
          id={WHEEL_ID}
          role="dialog"
          aria-modal="true"
          aria-label="Public site navigation"
          aria-hidden={!open}
          inert={!open}
          className={styles.wheel}
          data-open={open}
          data-dragging={dragging}
          data-snapping={snapping}
          style={{
            left: `${wheelLayout.anchorX - WHEEL_SIZE / 2}px`,
            top: `${wheelLayout.anchorY - WHEEL_SIZE / 2}px`,
            width: `${WHEEL_SIZE}px`,
            height: `${WHEEL_SIZE}px`,
            "--rotation": `${rotation}deg`,
            "--wheel-radius": `${WHEEL_RADIUS}px`,
          } as CSSProperties}
          {...handlers}
          onKeyDownCapture={handleKeyDownCapture}
        >
          <div className={styles.rotor}>
            <div className={styles.disc} />
            <svg className={styles.rings} viewBox="0 0 300 300" aria-hidden="true">
              <circle className={styles.outerRing} cx="150" cy="150" r="144" />
              <circle className={styles.innerRing} cx="150" cy="150" r="124" />
              <circle className={styles.tickRing} cx="150" cy="150" r="84" />
            </svg>
            <nav aria-label="Site sections">
              <ul className={styles.items}>
                {links.map(({ id, label, href, icon: Icon }, index) => {
                  const angle = links.length <= 1 ? WHEEL_ARC_SPAN / 2 : index * (WHEEL_ARC_SPAN / (links.length - 1));
                  const linkContent = <>
                    <Icon size={18} strokeWidth={1.6} aria-hidden="true" />
                    <span>{label}</span>
                  </>;
                  const linkProps = {
                    "data-wheel-focusable": "true" as const,
                    "aria-label": `Go to ${label} section`,
                    "aria-current": activeId === id ? "location" as const : undefined,
                    className: styles.item,
                    onFocus: () => revealItem(angle, revealAngle),
                    onClick: () => { onNavigate(id); closeWheel(false); },
                  };
                  const destination = href ?? `#${id}`;
                  return <li key={id} className={styles.itemPosition} style={{ "--angle": `${angle}deg`, "--index": index } as CSSProperties}>
                    {destination.startsWith("/") && !destination.startsWith("//")
                      ? <Link href={destination} {...linkProps}>{linkContent}</Link>
                      : <a href={destination} {...linkProps}>{linkContent}</a>}
                  </li>;
                })}
              </ul>
            </nav>
          </div>
          <button
            ref={closeRef}
            type="button"
            data-wheel-hub
            data-wheel-focusable="true"
            className={styles.closeButton}
            aria-label="Close site navigation"
            onClick={() => closeWheel(true)}
          >
            <X size={23} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      </div>
      {open && <p className={styles.hint} style={{ left: `${hintLeft}px`, top: `${hintTop}px` } as CSSProperties} aria-hidden="true">DRAG TO ROTATE</p>}
      </div>
    </>,
    document.body,
  );
}
