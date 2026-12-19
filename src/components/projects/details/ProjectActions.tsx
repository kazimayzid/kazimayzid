import { ArrowUpRight, Github } from "lucide-react";
import { safeProjectExternalUrl } from "@/lib/projects/external-url";
import styles from "@/components/projects/ProjectDetails.module.css";

type Props = { title: string; liveUrl: string | null; repositoryUrl: string | null; compact?: boolean };

export default function ProjectActions({ title, liveUrl, repositoryUrl, compact = false }: Props) {
  const safeLiveUrl = safeProjectExternalUrl(liveUrl);
  const safeRepositoryUrl = safeProjectExternalUrl(repositoryUrl);
  if (!safeLiveUrl && !safeRepositoryUrl) return null;

  return <div className={`${styles.actions} ${compact ? styles.compactActions : ""}`}>
    {safeLiveUrl && <a href={safeLiveUrl} target="_blank" rel="noopener noreferrer" aria-label={`Open ${title} live demo in a new tab`} className={styles.action}>
      <span>Live demo</span><ArrowUpRight size={16} aria-hidden="true" />
    </a>}
    {safeRepositoryUrl && <a href={safeRepositoryUrl} target="_blank" rel="noopener noreferrer" aria-label={`Open ${title} source repository in a new tab`} className={styles.action}>
      <Github size={15} aria-hidden="true" /><span>Repository</span><ArrowUpRight size={15} aria-hidden="true" />
    </a>}
  </div>;
}
