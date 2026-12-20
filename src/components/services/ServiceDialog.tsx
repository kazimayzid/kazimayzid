"use client";

import { useEffect, useRef } from "react";
import { useLenis } from "lenis/react";
import type { Service } from "@/types/service";
import { safeServiceExternalUrl } from "@/lib/services-data";
import styles from "./ServicesSection.module.css";

type Props = {
  service: Service;
  onClose: (options?: { restoreFocus?: boolean }) => void;
};

function DetailList({ title, items }: { title: string; items: readonly string[] }) {
  if (!items.length) return null;
  return <section className={styles.detailSection}>
    <h3>{title}</h3>
    <ul>{items.map((item, index) => <li key={`${title}-${index}`}>{item}</li>)}</ul>
  </section>;
}

export default function ServiceDialog({ service, onClose }: Props) {
  const lenis = useLenis();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const previousOverflow = useRef("");
  const restoreFocusRef = useRef(true);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    previousOverflow.current = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    if (!dialog.open) dialog.showModal();
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow.current;
    };
  }, []);

  return <dialog
    ref={dialogRef}
    className={styles.dialog}
    aria-labelledby="service-dialog-title"
    aria-describedby={service.summary ? "service-dialog-summary" : undefined}
    onCancel={(event) => { event.preventDefault(); dialogRef.current?.close(); }}
    onClose={() => {
      const restoreFocus = restoreFocusRef.current;
      restoreFocusRef.current = true;
      onClose({ restoreFocus });
      if (!restoreFocus) {
        requestAnimationFrame(() => {
          window.location.hash = "contact";
          lenis?.scrollTo("#contact");
        });
      }
    }}
    onClick={(event) => { if (event.target === event.currentTarget) dialogRef.current?.close(); }}
  >
    <article className={styles.dialogContent} data-lenis-prevent>
      <header className={styles.dialogHeader}>
        <div className={styles.dialogTitleGroup}>
          <p className="section-kicker">Service details</p>
          <h2 id="service-dialog-title" className="section-title">{service.title}</h2>
          {service.summary && <p id="service-dialog-summary" className="section-subtitle">{service.summary}</p>}
        </div>
        <button ref={closeRef} type="button" className={styles.closeButton} aria-label={`Close ${service.title} details`} onClick={() => dialogRef.current?.close()}>×</button>
      </header>

      {service.detail.offer && <section className={styles.detailSection}>
        <h3>What I offer</h3>
        <p>{service.detail.offer}</p>
      </section>}
      <DetailList title="Problems I can solve" items={service.detail.problems} />
      <DetailList title="Key deliverables" items={service.detail.deliverables} />
      <DetailList title="Technologies" items={service.detail.technologies} />

      {!!service.detail.projects.length && <section className={styles.detailSection}>
        <h3>Relevant projects</h3>
        <ul className={styles.projectList}>{service.detail.projects.map((project, index) => {
          const liveUrl = safeServiceExternalUrl(project.liveUrl ?? null);
          const repoUrl = safeServiceExternalUrl(project.repoUrl ?? null);
          return <li key={`${project.name}-${index}`}>
            <strong>{project.name}</strong>
            {project.note && <p>{project.note}</p>}
            <span className={styles.projectLinks}>
              {liveUrl && <a className={styles.projectLinkPrimary} href={liveUrl} target="_blank" rel="noopener noreferrer" aria-label={`Open ${project.name} live project in a new tab`}>Live</a>}
              {repoUrl && <a className={styles.projectLinkSecondary} href={repoUrl} target="_blank" rel="noopener noreferrer" aria-label={`Open ${project.name} source code in a new tab`}>Code</a>}
            </span>
          </li>;
        })}</ul>
      </section>}
      <footer className={styles.dialogFooter}>
        <a className="glass-button glass-button-primary" href="#contact" onClick={(event) => {
          event.preventDefault();
          restoreFocusRef.current = false;
          dialogRef.current?.close();
        }}>Discuss your project</a>
      </footer>
    </article>
  </dialog>;
}
