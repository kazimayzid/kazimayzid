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
    {pending
      ? <span className={styles.layer}>{pendingLabel}<span className={styles.spinner} aria-hidden="true" /></span>
      : <span className={styles.layer}>{children}</span>}
  </span>;
}
