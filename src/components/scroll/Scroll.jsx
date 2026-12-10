"use client";

import Container from "../container/Container";
import Marquee from "react-fast-marquee";
import { portfolioSkills } from "../../data/portfolio-skills";
import TechnologyParticleOrb from "../banner/TechnologyParticleOrb";

export default function Scroll() {
  return (
    <section id="skills" className="portfolio-section skills-section">
      <Container>
        <div data-aos="fade-up" className="w-full">
          <header className="section-heading">
            <h2 className="section-title">My Skills</h2>
          </header>
          <div className="skills-showcase">
            <div className="skills-featured-orb">
              <TechnologyParticleOrb className="skills-orb-visual" />
            </div>
            <div className="skills-list">
              <Marquee
                pauseOnClick={true}
                gradient={false}
                className="skill-marquee"
              >
                {portfolioSkills.map((item, idx) => (
                  <div key={idx} className="glass-card skill-tile">
                    <img src={item.icon.src} alt={item.title} />
                    <p className="glass-control glass-pill glass-tag skill-label">
                      {item.title}
                    </p>
                  </div>
                ))}
              </Marquee>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
