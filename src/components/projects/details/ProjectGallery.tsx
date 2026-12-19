"use client";

import { useCallback, useRef, useState } from "react";
import type { ProjectDetailImage } from "@/lib/projects/types";
import ProjectMediaImage from "@/components/projects/details/ProjectMediaImage";
import Lightbox from "@/components/projects/details/Lightbox";
import styles from "@/components/projects/ProjectDetails.module.css";

type Props = { title: string; images: ProjectDetailImage[] };

export default function ProjectGallery({ title, images }: Props) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const activeImage = images[activeIndex];
  const openViewer = (index: number, trigger: HTMLElement) => {
    returnFocusRef.current = trigger;
    setActiveIndex(index);
    setIsOpen(true);
  };
  const closeViewer = useCallback(() => setIsOpen(false), []);
  const changeImage = useCallback((index: number) => setActiveIndex(index), []);

  if (images.length === 0) {
    return <section className={styles.gallerySection} aria-label={`${title} media`}>
      <div className={`${styles.browserFrame} ${styles.imageFallback}`} role="img" aria-label={`${title} project image unavailable`}>
        <div className={styles.browserChrome} aria-hidden="true"><i /><i /><i /><span /></div>
        <p>Project preview unavailable</p>
      </div>
    </section>;
  }

  return <section className={styles.gallerySection} aria-label={`${title} media showcase`}>
    <div className={styles.browserFrame}>
      <div className={styles.browserChrome} aria-hidden="true"><i /><i /><i /><span>{title}</span></div>
      <button type="button" className={styles.mainImageButton} onClick={(event) => openViewer(activeIndex, event.currentTarget)} aria-label={`Open image ${activeIndex + 1}: ${activeImage.alt}`}>
        <ProjectMediaImage image={activeImage} title={title} className={styles.mainImage} sizes="(max-width: 767px) 100vw, 84vw" preload={activeIndex === 0} />
        <span className={styles.imageHint}>View image</span>
      </button>
    </div>
    <div className={styles.thumbnailRail} role="group" aria-label="Project image thumbnails">
      {images.map((image, index) => <button
        key={`${image.src}-${index}`}
        type="button"
        className={`${styles.thumbnailButton} ${index === activeIndex ? styles.activeThumbnail : ""}`}
        aria-label={`Open image ${index + 1}: ${image.alt}`}
        aria-pressed={index === activeIndex}
        onClick={(event) => openViewer(index, event.currentTarget)}
      >
        <ProjectMediaImage image={image} title={`${title} image ${index + 1}`} className={styles.thumbnailImage} sizes="120px" />
      </button>)}
    </div>
    <Lightbox images={images} title={title} activeIndex={activeIndex} isOpen={isOpen} onClose={closeViewer} onIndexChange={changeImage} returnFocusRef={returnFocusRef} />
  </section>;
}
