import type { ReactNode } from "react";
import styles from "./AsyncActionContent.module.css";

type Props = {
  children: ReactNode;
  pending?: boolean;
  pendingLabel: ReactNode;
};

/** Renders one label at a time and adds an indicator only while pending. */
export default function AsyncActionContent({ children, pending = false, pendingLabel }: Props) {
  return <span className={styles.content}>
    <span className={`${styles.layer} ${styles.measure}`} aria-hidden="true">
      {pending ? children : <>{pendingLabel}<span className={styles.spinnerSpace} /></>}
    </span>
    <span className={styles.layer} role={pending ? "status" : undefined} aria-live={pending ? "polite" : undefined} aria-atomic={pending ? true : undefined}>
      {pending ? <>{pendingLabel}<span className={styles.spinner} aria-hidden="true" /></> : children}
    </span>
  </span>;
}
