import { cache } from "react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Navbar from "@/components/navbar/Navbar";
import Footer from "@/components/footer/footer";
import PublicHudBackground from "@/components/background/PublicHudBackground";
import PublicLenisRoot from "@/components/scroll/PublicLenisRoot";
import PublicScrollProgress from "@/components/scroll/PublicScrollProgress";
import type { ProjectDetailImage } from "@/lib/projects/types";
import { createProjectMetadata } from "@/lib/projects/metadata";
import { getPublicSiteUrl } from "@/lib/site-url";
import { getPublishedProjectBySlug } from "@/server/project-data";
import styles from "@/components/projects/ProjectDetails.module.css";

const loadPublishedProject = cache((slug: string) => getPublishedProjectBySlug(slug));

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const project = await loadPublishedProject(slug);
  if (!project) notFound();
  return createProjectMetadata(project, getPublicSiteUrl());
}

function safeExternalUrl(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function ProjectImage({ image, title, cover = false }: { image: ProjectDetailImage; title: string; cover?: boolean }) {
  if (image.optimized) {
    return <Image
      src={image.src}
      alt={image.alt || title}
      fill
      preload={cover}
      loading={cover ? undefined : "lazy"}
      sizes={cover ? "(max-width: 767px) 100vw, 88vw" : "(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 33vw"}
      className={styles.image}
    />;
  }
  // CMS-managed external image hosts cannot be statically enumerated as Next Image remote patterns.
  // eslint-disable-next-line @next/next/no-img-element
  return <img
    src={image.src}
    alt={image.alt || title}
    loading={cover ? "eager" : "lazy"}
    fetchPriority={cover ? "high" : "auto"}
    decoding="async"
    className={styles.image}
  />;
}

export default async function ProjectDetailsPage({ params }: PageProps) {
  const { slug } = await params;
  const project = await loadPublishedProject(slug);
  if (!project) notFound();

  const liveUrl = safeExternalUrl(project.liveUrl);
  const repositoryUrl = safeExternalUrl(project.repositoryUrl);
  const overview = project.fullDescription?.trim() || project.shortDescription;

  return (
    <PublicLenisRoot>
      <PublicScrollProgress />
      <main className={`portfolio-site ${styles.site}`}>
        <PublicHudBackground />
        <div className={`portfolio-content ${styles.content}`}>
          <Navbar />
          <article className={styles.article}>
            <nav className={styles.breadcrumb} aria-label="Breadcrumb">
              <Link href="/projects">← Back to Projects</Link>
            </nav>

            <header className={styles.hero}>
              <div className={styles.heroCopy}>
                <p className={styles.category}>{project.category}</p>
                <h1 className={styles.title}>{project.title}</h1>
                {project.shortDescription && <p className={styles.summary}>{project.shortDescription}</p>}
                {(liveUrl || repositoryUrl) && <div className={styles.actions}>
                  {liveUrl && <a href={liveUrl} target="_blank" rel="noopener noreferrer" aria-label={`Open ${project.title} live demo in a new tab`} className={styles.action}>Live demo <span aria-hidden="true">↗</span></a>}
                  {repositoryUrl && <a href={repositoryUrl} target="_blank" rel="noopener noreferrer" aria-label={`Open ${project.title} source repository in a new tab`} className={styles.action}>GitHub <span aria-hidden="true">↗</span></a>}
                </div>}
              </div>
              {project.cover && <figure className={`${styles.cover} ${styles.mediaFrame}`}>
                <ProjectImage image={project.cover} title={project.title} cover />
                <figcaption className={styles.visuallyHidden}>{project.cover.alt}</figcaption>
              </figure>}
            </header>

            <div className={styles.bodyGrid}>
              <section className={styles.overview} aria-labelledby="project-overview">
                <p className={styles.sectionKicker}>The project</p>
                <h2 id="project-overview">Overview</h2>
                <p className={styles.description}>{overview}</p>
              </section>
              {project.tags.length > 0 && <section className={styles.technologies} aria-labelledby="project-technologies">
                <p className={styles.sectionKicker}>Tools & technologies</p>
                <h2 id="project-technologies">Built with</h2>
                <ul className={styles.tags}>{project.tags.map((tag) => <li key={tag}>{tag}</li>)}</ul>
              </section>}
            </div>

            {project.gallery.length > 0 && <section className={styles.showcase} aria-labelledby="project-showcase">
              <div className={styles.showcaseHeading}>
                <p className={styles.sectionKicker}>Visual showcase</p>
                <h2 id="project-showcase">Inside the project</h2>
                <p>Open any image to view it at full size.</p>
              </div>
              <ul className={styles.gallery}>
                {project.gallery.map((image, index) => <li key={`${image.src}-${index}`}>
                  <a className={`${styles.galleryLink} ${styles.mediaFrame}`} href={image.src} target="_blank" rel="noopener noreferrer" aria-label={`Open image ${index + 1}: ${image.alt} in a new tab`}>
                    <ProjectImage image={image} title={`${project.title} image ${index + 1}`} />
                  </a>
                </li>)}
              </ul>
            </section>}

            <footer className={styles.pageFooter}>
              <Link href="/projects" className={styles.backButton}>← Explore all projects</Link>
            </footer>
          </article>
          <Footer />
        </div>
      </main>
    </PublicLenisRoot>
  );
}
