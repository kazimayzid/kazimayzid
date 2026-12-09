"use client";

import { Dialog } from "@base-ui/react/dialog";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { X } from "lucide-react";
import type { ReactNode } from "react";

export type AdminDialogProps = {
  open: boolean;
  title: string;
  description?: string;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
  className?: string;
  closeLabel?: string;
};

export function AdminDialog({
  open,
  title,
  description,
  onOpenChange,
  children,
  className = "",
  closeLabel = "Close dialog",
}: AdminDialogProps) {
  return <Dialog.Root open={open} onOpenChange={onOpenChange}>
    <MotionConfig reducedMotion="user">
      <AnimatePresence>
        {open && <Dialog.Portal keepMounted>
          <Dialog.Backdrop render={<motion.div
            className="admin-dialog-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
          />} />
          <Dialog.Viewport className="admin-dialog-viewport">
            <Dialog.Popup render={<motion.section
              className={`admin-dialog-popup hud-panel ${className}`}
              initial={{ opacity: 0, y: 10, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.99 }}
              transition={{ type: "spring", stiffness: 420, damping: 34, mass: 0.75 }}
            />}>
              <header className="flex items-start justify-between gap-4 border-b hud-border-subtle px-5 py-4 sm:px-7">
                <div className="min-w-0">
                  <Dialog.Title className="hud-display text-sm sm:text-base">{title}</Dialog.Title>
                  {description && <Dialog.Description className="hud-muted mt-2 text-sm">{description}</Dialog.Description>}
                </div>
                <Dialog.Close aria-label={closeLabel} className="hud-button hud-button-ghost min-h-10 shrink-0 p-2">
                  <X aria-hidden="true" size={18} />
                </Dialog.Close>
              </header>
              <div className="hud-scrollbar max-h-[calc(100dvh-7rem)] overflow-y-auto p-4 sm:p-6">{children}</div>
            </Dialog.Popup>
          </Dialog.Viewport>
        </Dialog.Portal>}
      </AnimatePresence>
    </MotionConfig>
  </Dialog.Root>;
}
