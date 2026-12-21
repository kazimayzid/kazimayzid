"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createPortal } from "react-dom";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from "react";
import { X } from "lucide-react";
import { adminNavigation, isAdminNavigationItemActive } from "@/components/admin/navigation";
import { useAdminNavigationTarget } from "@/components/admin/AdminHUD";
import { getAdminNavigationTarget, getAdminRouteKey } from "@/components/admin/admin-navigation-feedback.logic";

const WHEEL_ID = "admin-radial-wheel";
const STEP = 45;
const DRAG_THRESHOLD = 8;

type PointerTrack = {
  pointerId: number;
  startX: number;
  startY: number;
  lastAngle: number;
  lastTime: number;
  accumulated: number;
  startRotation: number;
  velocity: number;
  dragging: boolean;
};

function normalizeDelta(delta: number) {
  return ((delta + 180) % 360 + 360) % 360 - 180;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function pointerAngle(event: ReactPointerEvent<HTMLElement>, element: HTMLElement) {
  const rect = element.getBoundingClientRect();
  const dx = event.clientX - (rect.left + rect.width / 2);
  const dy = event.clientY - (rect.top + rect.height / 2);
  return Math.atan2(dx, -dy) * 180 / Math.PI;
}

export default function RadialNavigation({ onOpenChange, newMessageCount = 0 }: { onOpenChange: (open: boolean) => void; newMessageCount?: number }) {
  const pathname = usePathname();
  const pendingRoute = useAdminNavigationTarget();
  const [isMobile, setIsMobile] = useState(false);
  const [open, setOpen] = useState(false);
  const [rotation, setRotation] = useState(-90);
  const [dragging, setDragging] = useState(false);
  const [snapping, setSnapping] = useState(false);
  const [portalReady, setPortalReady] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const hubRef = useRef<HTMLButtonElement>(null);
  const wheelRef = useRef<HTMLDivElement>(null);
  const rotationRef = useRef(-90);
  const pointerRef = useRef<PointerTrack | null>(null);
  const dragClickUntilRef = useRef(0);
  const dragTimerRef = useRef<number | null>(null);
  const previousPathnameRef = useRef(pathname);

  const setWheelRotation = useCallback((value: number, shouldSnap = true) => {
    rotationRef.current = value;
    setRotation(value);
    setSnapping(shouldSnap);
  }, []);

  const closeWheel = useCallback((restoreFocus = true) => {
    setOpen(false);
    pointerRef.current = null;
    setDragging(false);
    if (restoreFocus && isMobile) {
      requestAnimationFrame(() => triggerRef.current?.focus());
    }
  }, [isMobile]);

  useEffect(() => {
    setPortalReady(true);
    const breakpoint = window.matchMedia("(max-width: 700px)");
    const updateViewport = () => setIsMobile(breakpoint.matches);
    updateViewport();
    breakpoint.addEventListener("change", updateViewport);
    return () => breakpoint.removeEventListener("change", updateViewport);
  }, []);

  useEffect(() => {
    if (!isMobile) {
      setOpen(false);
      pointerRef.current = null;
      setDragging(false);
      setWheelRotation(-90, false);
    }
  }, [isMobile, setWheelRotation]);

  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => hubRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [open, isMobile]);

  useEffect(() => {
    onOpenChange(open);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previousOverflow; };
  }, [open]);

  useEffect(() => {
    if (previousPathnameRef.current === pathname) return;
    previousPathnameRef.current = pathname;
    if (open) closeWheel(false);
  }, [pathname, open, closeWheel]);

  useEffect(() => () => {
    if (dragTimerRef.current !== null) window.clearTimeout(dragTimerRef.current);
  }, []);

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!open || event.target instanceof Element && event.target.closest("[data-wheel-hub]")) return;
    if (!wheelRef.current) return;
    const now = event.timeStamp;
    pointerRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      lastAngle: pointerAngle(event, wheelRef.current),
      lastTime: now,
      accumulated: 0,
      startRotation: rotationRef.current,
      velocity: 0,
      dragging: false,
    };
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const track = pointerRef.current;
    const wheel = wheelRef.current;
    if (!track || !wheel || track.pointerId !== event.pointerId) return;
    const moved = Math.hypot(event.clientX - track.startX, event.clientY - track.startY);
    if (!track.dragging && moved <= DRAG_THRESHOLD) return;
    if (!track.dragging) {
      track.dragging = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      setDragging(true);
      setSnapping(false);
    }
    event.preventDefault();
    const angle = pointerAngle(event, wheel);
    const delta = normalizeDelta(angle - track.lastAngle);
    track.accumulated += delta;
    const dt = Math.max(1, event.timeStamp - track.lastTime);
    track.velocity = .6 * track.velocity + .4 * (delta / dt);
    track.lastAngle = angle;
    track.lastTime = event.timeStamp;
    const next = track.startRotation + track.accumulated;
    rotationRef.current = next;
    wheel.style.setProperty("--r", `${next}deg`);
  };

  const finishPointer = (event: ReactPointerEvent<HTMLDivElement>) => {
    const track = pointerRef.current;
    if (!track || track.pointerId !== event.pointerId) return;
    pointerRef.current = null;
    if (!track.dragging) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    const inertia = clamp(track.velocity * 200, -150, 150);
    const target = Math.round((rotationRef.current + inertia) / STEP) * STEP;
    dragClickUntilRef.current = Date.now() + 60;
    if (dragTimerRef.current !== null) window.clearTimeout(dragTimerRef.current);
    dragTimerRef.current = window.setTimeout(() => { dragClickUntilRef.current = 0; }, 70);
    setDragging(false);
    setWheelRotation(target, true);
  };

  const rotateBy = (amount: number) => setWheelRotation(rotationRef.current + amount, true);

  const focusWheelItem = (itemAngle: number) => {
    const d = (((-45 - itemAngle - rotationRef.current) % 360) + 540) % 360 - 180;
    setWheelRotation(rotationRef.current + d, true);
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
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
    if (event.key === "Tab") {
      const focusable = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("[data-wheel-focusable='true']"));
      if (!focusable.length) return;
      const current = focusable.indexOf(document.activeElement as HTMLElement);
      const next = event.shiftKey
        ? (current <= 0 ? focusable.length - 1 : current - 1)
        : (current < 0 || current === focusable.length - 1 ? 0 : current + 1);
      event.preventDefault();
      focusable[next]?.focus();
    }
  };

  const handleClickCapture = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (Date.now() < dragClickUntilRef.current) {
      event.preventDefault();
      event.stopPropagation();
    }
  };

  const activeItems = adminNavigation.filter((item) => item.active);
  if (!portalReady || !isMobile) return null;

  return createPortal(
    <div className="admin-radial-navigation">
      <button
        type="button"
        className="radial-scrim"
        aria-label="Close navigation wheel"
        aria-hidden={!open}
        tabIndex={-1}
        inert={!open}
        onClick={() => closeWheel(true)}
      />
      <button
        ref={triggerRef}
        type="button"
        className="radial-trigger"
        aria-label="Open navigation wheel"
        aria-expanded={open}
        aria-controls={WHEEL_ID}
        aria-hidden={open}
        tabIndex={open ? -1 : 0}
        onClick={() => { setSnapping(false); setOpen(true); }}
      >
        <svg className="radial-trigger-core" viewBox="0 0 38 38" aria-hidden="true">
          <circle className="radial-trigger-dashed-ring" cx="19" cy="19" r="17" />
          <circle className="radial-trigger-inner-ring" cx="19" cy="19" r="12.5" />
          <circle className="radial-trigger-center" cx="19" cy="19" r="3.5" />
        </svg>
      </button>
      <div className="radial-wheel-clip" data-open={open}>
        <div
          id={WHEEL_ID}
          ref={wheelRef}
          role="dialog"
          aria-modal="true"
          aria-label="Admin navigation wheel"
          aria-hidden={!open}
          inert={!open}
          className="radial-wheel"
          data-open={open}
          data-dragging={dragging}
          data-snapping={snapping}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishPointer}
          onPointerCancel={finishPointer}
          onKeyDownCapture={handleKeyDown}
          onClickCapture={handleClickCapture}
          style={{ "--r": `${rotation}deg` } as CSSProperties}
        >
          <div className="radial-rotor">
            <div className="radial-glass-disc" />
            <svg className="radial-rings" viewBox="0 0 300 300" aria-hidden="true">
              <circle className="radial-ring-outer" cx="150" cy="150" r="144" />
              <circle className="radial-ring-secondary" cx="150" cy="150" r="138" />
              <circle className="radial-ring-ticks" cx="150" cy="150" r="84" />
              <circle className="radial-ring-inner" cx="150" cy="150" r="66" />
            </svg>
            <div className="radial-wheel-items">
              {activeItems.map((item, index) => {
                const Icon = item.icon;
                const angle = index * STEP;
                const active = isAdminNavigationItemActive(item.href, pathname);
                const pendingPath = pendingRoute ? new URL(pendingRoute, "http://admin.local").pathname : null;
                const pending = pendingRoute === getAdminRouteKey(item.href)
                  || (pendingPath !== null && pendingPath !== item.href && isAdminNavigationItemActive(item.href, pendingPath));
                return (
                  <div
                    key={item.href}
                    className="radial-wheel-item"
                    style={{ "--a": `${angle}deg`, "--i": index } as CSSProperties}
                  >
                    <Link
                      href={item.href}
                      data-wheel-focusable="true"
                      aria-current={active ? "page" : undefined}
                      aria-busy={pending || undefined}
                      className="radial-wheel-link"
                      data-active={active}
                      data-pending={pending}
                      onFocus={() => focusWheelItem(angle)}
                      onClick={() => {
                        if (!getAdminNavigationTarget(window.location.href, item.href)) closeWheel(false);
                      }}
                      aria-label={`${item.label === "Messages" && newMessageCount > 0 ? `${item.label}, ${newMessageCount} new messages` : item.label}${pending ? ", loading" : ""}`}
                    >
                      <Icon size={19} strokeWidth={1.5} aria-hidden="true" />
                      <span className="radial-wheel-label">{item.shortLabel}</span>
                      {pending && <><span className="radial-wheel-spinner" aria-hidden="true" /><span className="sr-only" role="status" aria-live="polite">Loading {item.label}</span></>}
                      {item.label === "Messages" && newMessageCount > 0 && <span className="radial-message-count" aria-hidden="true">{newMessageCount > 99 ? "99+" : newMessageCount}</span>}
                    </Link>
                  </div>
                );
              })}
            </div>
          </div>
          <button
            ref={hubRef}
            type="button"
            data-wheel-hub
            data-wheel-focusable="true"
            className="radial-wheel-hub"
            aria-label="Close navigation wheel"
            onClick={() => closeWheel(true)}
          >
            <X size={24} strokeWidth={2.2} aria-hidden="true" />
          </button>
        </div>
      </div>
      {open && <p className="radial-wheel-hint" aria-hidden="true">DRAG TO ROTATE</p>}
    </div>,
    document.body,
  );
}
