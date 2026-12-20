import { cache } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Navbar from "@/components/navbar/Navbar";
import Footer from "@/components/footer/footer";
import PublicHudBackground from "@/components/background/PublicHudBackground";
import PublicLenisRoot from "@/components/scroll/PublicLenisRoot";
import PublicScrollProgress from "@/components/scroll/PublicScrollProgress";
import FeatureGrid from "@/components/projects/details/FeatureGrid";
import InfoSidebar from "@/components/projects/details/InfoSidebar";
import ProjectGallery from "@/components/projects/details/ProjectGallery";
import ProjectHero from "@/components/projects/details/ProjectHero";
import ProjectPager from "@/components/projects/details/ProjectPager";
import ProjectSection from "@/components/projects/details/ProjectSection";
import TechStack from "@/components/projects/details/TechStack";
import { createProjectMetadata } from "@/lib/projects/metadata";
import { createProjectStructuredData, serializeProjectStructuredData } from "@/lib/projects/structured-data";
import { getPublicSiteUrl } from "@/lib/site-url";
import { getPublishedProjectBySlug, getPublishedProjectNavigation } from "@/server/project-data";
import styles from "@/components/projects/ProjectDetails.module.css";
import NavigationPageReady from "@/components/navigation-loading/NavigationPageReady";

export const dynamic = "force-dynamic";

const loadPublishedProject = cache((slug: string) => getPublishedProjectBySlug(slug));

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const project = await loadPublishedProject(slug);
  if (!project) notFound();
  return createProjectMetadata(project, getPublicSiteUrl());
}

export default async function ProjectDetailsPage({ params }: PageProps) {
  const { slug } = await params;
  const [project, navigation] = await Promise.all([
    loadPublishedProject(slug),
    getPublishedProjectNavigation(slug),
  ]);
  if (!project) notFound();

  const images = [...(project.cover ? [project.cover] : []), ...project.gallery];
  const overview = project.fullDescription?.trim() || project.shortDescription;
  const siteUrl = getPublicSiteUrl();
  const structuredData = createProjectStructuredData(project, siteUrl);

  return (
    <PublicLenisRoot>
      <PublicScrollProgress />
      <main className={`portfolio-site ${styles.site}`}>
        <PublicHudBackground />
        <div className={`portfolio-content ${styles.content}`}>
          <Navbar />
          <article className={styles.article}>
            <nav className={styles.breadcrumb} aria-label="Project navigation">
              <Link href="/projects">← Back to Projects</Link>
            </nav>

            <ProjectHero project={project} />
            <ProjectGallery title={project.title} images={images} />

            <div className={styles.bodyGrid}>
              <InfoSidebar project={project} />
              <div className={styles.caseStudyMain}>
                {overview && <ProjectSection id="project-overview" eyebrow="The project" title="Overview">
                  <p className={styles.description}>{overview}</p>
                </ProjectSection>}
                <FeatureGrid features={project.features} />
                <TechStack tags={project.tags} />
                {!!project.technicalNotes?.length && <ProjectSection id="project-technical-notes" eyebrow="Implementation" title="Technical notes">
                  <ul className={styles.textList}>{project.technicalNotes.map((note, index) => <li key={`${index}-${note}`}>{note}</li>)}</ul>
                </ProjectSection>}
                {!!project.learnings?.length && <ProjectSection id="project-learnings" eyebrow="Reflection" title="What I learned">
                  <ul className={styles.textList}>{project.learnings.map((lesson, index) => <li key={`${index}-${lesson}`}>{lesson}</li>)}</ul>
                </ProjectSection>}
              </div>
            </div>

            <ProjectPager navigation={navigation} />
            <footer className={styles.pageFooter}>
              <Link href="/projects" className={styles.backButton}>← Explore all projects</Link>
            </footer>
          </article>
          <Footer />
        </div>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeProjectStructuredData(structuredData) }} />
      </main>
      <NavigationPageReady />
    </PublicLenisRoot>
  );
}
