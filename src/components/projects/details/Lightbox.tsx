"use client";

import { useEffect, useRef, type MutableRefObject } from "react";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import type { ProjectDetailImage } from "@/lib/projects/types";
import ProjectMediaImage from "@/components/projects/details/ProjectMediaImage";
import styles from "@/components/projects/ProjectDetails.module.css";

type Props = {
  images: ProjectDetailImage[];
  title: string;
  activeIndex: number;
  isOpen: boolean;
  onClose: () => void;
  onIndexChange: (index: number) => void;
  returnFocusRef: MutableRefObject<HTMLElement | null>;
};

export default function Lightbox({ images, title, activeIndex, isOpen, onClose, onIndexChange, returnFocusRef }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const activeIndexRef = useRef(activeIndex);
  const image = images[activeIndex];
  activeIndexRef.current = activeIndex;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!isOpen || !dialog) return;

    const restoreTarget = returnFocusRef.current;
    if (!dialog.open) dialog.showModal();
    closeButtonRef.current?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        onIndexChange((activeIndexRef.current - 1 + images.length) % images.length);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        onIndexChange((activeIndexRef.current + 1) % images.length);
      } else if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      } else if (event.key === "Tab") {
        const focusable = Array.from(dialog.querySelectorAll<HTMLElement>(
          'button:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])',
        ));
        const first = focusable[0];
        const last = focusable.at(-1);
        if (!first || !last) {
          event.preventDefault();
        } else if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    }

    dialog.addEventListener("keydown", onKeyDown);
    return () => {
      dialog.removeEventListener("keydown", onKeyDown);
      if (dialog.open) dialog.close();
      if (restoreTarget?.isConnected) restoreTarget.focus();
    };
  }, [images.length, isOpen, onClose, onIndexChange, returnFocusRef]);

  if (!images.length || !image) return null;

  return <dialog
    ref={dialogRef}
    className={styles.lightbox}
    aria-label={`${title} image viewer`}
    onCancel={(event) => { event.preventDefault(); onClose(); }}
    onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
  >
    <div className={styles.lightboxContent}>
      <div className={styles.lightboxToolbar}>
        <p aria-live="polite">{image.alt || `${title} image ${activeIndex + 1}`} <span>· {activeIndex + 1} of {images.length}</span></p>
        <button ref={closeButtonRef} type="button" className={styles.lightboxControl} onClick={onClose} aria-label="Close image viewer"><X aria-hidden="true" /></button>
      </div>
      <div className={styles.lightboxMedia}>
        <ProjectMediaImage image={image} title={`${title} image ${activeIndex + 1}`} className={styles.lightboxImage} sizes="100vw" />
      </div>
      {images.length > 1 && <div className={styles.lightboxNavigation}>
        <button type="button" className={styles.lightboxControl} onClick={() => onIndexChange((activeIndex - 1 + images.length) % images.length)} aria-label="Previous image"><ArrowLeft aria-hidden="true" /><span>Previous</span></button>
        <button type="button" className={styles.lightboxControl} onClick={() => onIndexChange((activeIndex + 1) % images.length)} aria-label="Next image"><span>Next</span><ArrowRight aria-hidden="true" /></button>
      </div>}
    </div>
  </dialog>;
}
