import Container from "../container/Container";
import { Github, Link } from "lucide-react";

export default function Projects({ projects }) {
  return (
    <section id="projects" className="portfolio-section projects-section" data-aos="fade-up">
      <Container>
        <header className="section-heading">
          <span className="section-kicker">Some of my Work</span>
          <h2 className="section-title">Projects</h2>
        </header>
        {projects.length === 0 ? (
          <p className="project-empty">No published projects are available yet.</p>
        ) : (
          <div className="project-grid">
            {projects.map((item, index) => (
              <article
                data-aos={index % 2 === 0 ? "fade-left" : "fade-right"}
                key={item.slug}
                className="glass-card project-card"
              >
                <div className="project-image">
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={`${item.title} project preview`}
                      loading="lazy"
                    />
                  ) : (
                    <div aria-label={`${item.title} project has no cover image`} className="grid h-full place-items-center border border-borderColor text-detailsColor">
                      {item.title}
                    </div>
                  )}
                </div>
                <div className="project-copy">
                  <h3 className="project-title">{item.title}</h3>
                  {(item.shortDescription || item.fullDescription) && (
                    <p className="project-description">{item.shortDescription || item.fullDescription}</p>
                  )}
                  <div className="project-actions">
                    {item.liveUrl && (
                      <a href={item.liveUrl} target="_blank" rel="noopener noreferrer" aria-label={`Open ${item.title} live project in a new tab`}>
                        <Link aria-hidden="true" size={18} />
                      </a>
                    )}
                    {item.repositoryUrl && (
                      <a href={item.repositoryUrl} target="_blank" rel="noopener noreferrer" aria-label={`View ${item.title} source repository in a new tab`}>
                        <Github aria-hidden="true" size={18} />
                      </a>
                    )}
                  </div>
                  <div className="project-tags">
                    {item.tags.map((tag, tagIndex) => (
                      <span key={`${item.slug}-${tag}-${tagIndex}`} className="glass-control glass-pill glass-tag project-tag">
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </Container>
    </section>
  );
}
