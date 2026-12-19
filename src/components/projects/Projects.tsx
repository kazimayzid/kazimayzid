"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowDown, ArrowUpRight, Github, RotateCw } from "lucide-react";
import { useRef, useState, useTransition, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import Container from "@/components/container/Container";
import type { Project, PublishedProjectsResult } from "@/lib/projects/types";
import styles from "@/components/projects/Projects.module.css";
import NetworkBackground from "@/components/projects/NetworkBackground";
import AsyncActionContent from "@/components/ui/AsyncActionContent";

type Props = { result: PublishedProjectsResult; page?: "home" | "listing"; initialCategory?: string };

function ProjectThumbnail({ project, featured }: { project: Project; featured: boolean }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className={styles.thumbnail}>
      {project.image && !failed ? (
        project.image.optimized ? (
          <Image fill src={project.image.src} alt={project.image.alt} sizes={featured ? "(max-width: 639px) 100vw, 58vw" : "(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 33vw"} className={styles.coverImage} onError={() => setFailed(true)} />
        ) : (
          // External media domains are managed in the CMS and cannot be statically allowlisted.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={project.image.src} alt={project.image.alt} loading="lazy" className={styles.coverImage} onError={() => setFailed(true)} />
        )
      ) : (
        <div className={styles.browserMockup} aria-label="Project preview placeholder">
          <div className={styles.browserBar}><i /><i /><i /><span /></div>
          <div className={styles.mockupBody}><span className={styles.mockupLine} /><span className={styles.mockupLineShort} /><div className={styles.mockupChart}>{[38, 58, 45, 82, 66, 94].map((height, index) => <i style={{ "--bar-height": `${height}%`, "--bar-index": index } as CSSProperties} key={index} />)}</div></div>
          <span className={styles.previewTitle}>{project.title}</span>
        </div>
      )}
      <span className={styles.imageVignette} aria-hidden="true" />
    </div>
  );
}

function ProjectCard({ project, featured, reduceMotion, index }: { project: Project; featured: boolean; reduceMotion: boolean; index: number }) {
  const ref = useRef<HTMLElement>(null);
  const handlePointerMove = (event: PointerEvent<HTMLElement>) => {
    if (reduceMotion || event.pointerType !== "mouse") return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width;
    const y = (event.clientY - bounds.top) / bounds.height;
    event.currentTarget.style.setProperty("--spot-x", `${x * 100}%`);
    event.currentTarget.style.setProperty("--spot-y", `${y * 100}%`);
    event.currentTarget.style.setProperty("--tilt-x", `${(0.5 - y) * 3}deg`);
    event.currentTarget.style.setProperty("--tilt-y", `${(x - 0.5) * 3}deg`);
  };
  const clearPointer = () => {
    if (!ref.current) return;
    ref.current.style.setProperty("--tilt-x", "0deg");
    ref.current.style.setProperty("--tilt-y", "0deg");
  };
  const reveal = reduceMotion ? { duration: 0.01 } : { duration: 0.5, delay: Math.min(index * 0.07, 0.28) };

  return (
    <motion.article
      ref={ref}
      layout
      className={`${styles.card} ${featured ? styles.featured : ""}`}
      initial={{ opacity: 0, y: reduceMotion ? 0 : 24, filter: reduceMotion ? "none" : "blur(8px)" }}
      whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      viewport={{ once: true, amount: 0.12 }}
      transition={reveal}
      onPointerMove={handlePointerMove}
      onPointerLeave={clearPointer}
    >
      <ProjectThumbnail project={project} featured={featured} />
      <div className={styles.copy}>
        <div className={styles.cardEyebrow}><span>{project.category}</span>{featured && <span className={styles.featuredLabel}>Featured</span>}</div>
        <h3 className={styles.title}>{project.title}</h3>
        {project.description && <p className={styles.description}>{project.description}</p>}
        {project.tags.length > 0 && <ul className={styles.tags} aria-label="Technologies used">{project.tags.map((tag, tagIndex) => <motion.li key={`${project.id}-${tag}`} initial={reduceMotion ? false : { opacity: 0, scale: 0.85 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }} transition={{ duration: reduceMotion ? 0 : 0.22, delay: reduceMotion ? 0 : 0.12 + tagIndex * 0.045 }}>{tag}</motion.li>)}</ul>}
        <div className={styles.actions}>
          <Link href={`/projects/${encodeURIComponent(project.slug)}`} className={styles.detailLink} aria-label={`View full details for ${project.title}`}><span>View Project Details</span><ArrowUpRight size={16} aria-hidden="true" /></Link>
          {project.liveUrl && <a href={project.liveUrl} target="_blank" rel="noopener noreferrer" aria-label={`Open ${project.title} live demo in a new tab`} className={styles.actionLink}><span>Live demo</span><ArrowUpRight size={16} aria-hidden="true" /></a>}
          {project.githubUrl && <a href={project.githubUrl} target="_blank" rel="noopener noreferrer" aria-label={`Open ${project.title} GitHub repository in a new tab`} className={styles.actionLink}><Github size={15} aria-hidden="true" /><span>GitHub</span><ArrowUpRight size={15} aria-hidden="true" /></a>}
        </div>
      </div>
    </motion.article>
  );
}

function TechMarquee({ projects, reduceMotion }: { projects: Project[]; reduceMotion: boolean }) {
  const technologies = [...new Set(projects.flatMap((project) => project.tags))];
  if (technologies.length === 0) return null;
  return <div className={styles.marquee} aria-label={`Project technologies: ${technologies.join(", ")}`}>
    <motion.div className={styles.marqueeTrack} animate={reduceMotion ? undefined : { x: ["0%", "-50%"] }} transition={reduceMotion ? undefined : { duration: Math.max(24, technologies.length * 3), repeat: Infinity, ease: "linear" }}>
      {[0, 1].map((copy) => <div className={styles.marqueeGroup} aria-hidden={copy === 1} key={copy}>{technologies.map((tech, index) => <span key={`${copy}-${tech}`}>{tech}<i aria-hidden="true">✳</i></span>)}</div>)}
    </motion.div>
  </div>;
}

export default function Projects({ result, page = "home", initialCategory = "All" }: Props) {
  const router = useRouter();
  const [isRefreshing, startRefresh] = useTransition();
  const reduceMotionPreference = useReducedMotion();
  const reduceMotion = reduceMotionPreference ?? false;
  const isListingPage = page === "listing";
  const [activeCategory, setActiveCategory] = useState(initialCategory || "All");
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const network = <NetworkBackground className={styles.networkCanvas} colorRgb="159 192 238" lightColorRgb="65 107 156" />;

  if (result.status === "error") {
    return <section id="projects" className={`portfolio-section projects-section ${styles.section} ${isListingPage ? styles.listingSection : ""}`}>
      {network}
      <div className={styles.contentLayer}><Container><header className="section-heading"><span className="section-kicker">{isListingPage ? "Complete collection" : "Selected work"}</span>{isListingPage ? <h1 className="section-title">All Projects</h1> : <h2 className="section-title">Projects</h2>}<p className="section-subtitle">{isListingPage ? "Explore published projects, products, and experiments." : "A selection of digital products, experiments, and ideas brought to life."}</p></header><div className={styles.stateBox} role="alert"><h3>Projects couldn’t load</h3><p>Please try again in a moment.</p><button type="button" disabled={isRefreshing} aria-busy={isRefreshing || undefined} className={styles.retryButton} onClick={() => startRefresh(() => router.refresh())}><AsyncActionContent pending={isRefreshing} pendingLabel="Retrying…"><RotateCw size={15} aria-hidden="true" />Retry</AsyncActionContent></button></div></Container></div>
    </section>;
  }

  const { projects } = result;
  const categories = [...new Map(projects.map((project) => [project.category.trim().toLocaleLowerCase(), project.category.trim()])).entries()]
    .map(([, label]) => label).filter(Boolean).sort((a, b) => a.localeCompare(b));
  const tabs = ["All", ...categories];
  const selectedTab = tabs.includes(activeCategory) ? activeCategory : "All";
  const filtered = selectedTab === "All" ? projects : projects.filter((project) => project.category.trim().toLocaleLowerCase() === selectedTab.toLocaleLowerCase());
  const visibleProjects = isListingPage ? filtered : filtered.slice(0, 4);
  const featured = isListingPage ? undefined : visibleProjects[0];
  const displayed = featured ? visibleProjects.slice(1) : visibleProjects;
  const hasTechnologies = projects.some((project) => project.tags.length > 0);
  const onTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let next = index;
    if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
    else if (event.key === "ArrowLeft") next = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = tabs.length - 1;
    else return;
    event.preventDefault();
    tabRefs.current[next]?.focus();
    setActiveCategory(tabs[next]);
  };

  return (
    <section id="projects" className={`portfolio-section projects-section ${styles.section} ${isListingPage ? styles.listingSection : ""}`}>
      {network}
      <div className={styles.contentLayer}><Container>
        <header className="section-heading">
          <span className="section-kicker">{isListingPage ? "Complete collection" : "Selected work"}</span>
          {isListingPage ? <motion.h1 className="section-title" initial="hidden" whileInView="visible" viewport={{ once: true }} variants={{ hidden: {}, visible: { transition: { staggerChildren: reduceMotion ? 0 : 0.07 } } }}>{"All Projects".split(" ").map((word) => <motion.span key={word} className={styles.headingWord} variants={{ hidden: { opacity: reduceMotion ? 1 : 0, y: reduceMotion ? 0 : 12 }, visible: { opacity: 1, y: 0, transition: { duration: reduceMotion ? 0 : 0.35 } } }}>{word}{" "}</motion.span>)}</motion.h1> : <motion.h2 className="section-title" initial="hidden" whileInView="visible" viewport={{ once: true }} variants={{ hidden: {}, visible: { transition: { staggerChildren: reduceMotion ? 0 : 0.07 } } }}><motion.span className={styles.headingWord} variants={{ hidden: { opacity: reduceMotion ? 1 : 0, y: reduceMotion ? 0 : 12 }, visible: { opacity: 1, y: 0, transition: { duration: reduceMotion ? 0 : 0.35 } } }}>Thoughtful</motion.span>{" "}{["projects", "built", "to", "make", "an", "impact"].map((word, index) => <motion.span key={`${word}-${index}`} variants={{ hidden: { opacity: reduceMotion ? 1 : 0, y: reduceMotion ? 0 : 12 }, visible: { opacity: 1, y: 0, transition: { duration: reduceMotion ? 0 : 0.35 } } }}>{word}{index === 0 ? <br className={styles.headingBreak} /> : " "}</motion.span>)}</motion.h2>}
          <p className="section-subtitle">{isListingPage ? "Explore published products, experiments, and ideas brought to life." : "A selection of digital products, experiments, and ideas brought to life."}</p>
        </header>

        {projects.length > 0 && <div className={styles.filters} role="tablist" aria-label="Filter projects by category">{tabs.map((tab, index) => <button key={tab} ref={(node) => { tabRefs.current[index] = node; }} id={`project-tab-${index}`} type="button" role="tab" aria-selected={selectedTab === tab} aria-controls="project-tabpanel" tabIndex={selectedTab === tab ? 0 : -1} onClick={() => setActiveCategory(tab)} onKeyDown={(event) => onTabKeyDown(event, index)} className={`${styles.filterTab} ${selectedTab === tab ? styles.filterActive : ""}`}>{tab}</button>)}</div>}

        {projects.length === 0 ? <div className={styles.stateBox} role="status"><h3>No projects yet</h3><p>Published projects will appear here.</p></div> : (
          <div id="project-tabpanel" role="tabpanel" aria-labelledby={`project-tab-${tabs.indexOf(selectedTab)}`} tabIndex={0} className={styles.panel}>
            <AnimatePresence mode="popLayout" initial={false}>
              {featured && <ProjectCard key={featured.id} project={featured} featured reduceMotion={reduceMotion} index={0} />}
            </AnimatePresence>
            {displayed.length > 0 ? <motion.div layout className={styles.grid}>
              <AnimatePresence mode="popLayout" initial={false}>
                {displayed.map((project, index) => <ProjectCard key={project.id} project={project} featured={false} reduceMotion={reduceMotion} index={index} />)}
              </AnimatePresence>
            </motion.div> : !featured ? <p className={styles.emptyFilter}>No projects in this category yet.</p> : null}
          </div>
        )}
        {!isListingPage && projects.length > 4 && <div className={styles.moreProjectsWrap}><Link className={styles.moreProjects} href={selectedTab === "All" ? "/projects" : `/projects?category=${encodeURIComponent(selectedTab)}`}>View More Projects<ArrowUpRight size={16} aria-hidden="true" /></Link></div>}
        {hasTechnologies && <div className={styles.marqueeLabel}><span>Built with</span><ArrowDown size={13} aria-hidden="true" /></div>}
        <TechMarquee projects={projects} reduceMotion={reduceMotion} />
      </Container></div>
    </section>
  );
}
