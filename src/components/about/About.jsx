import Container from "../container/Container";
import AboutPortrait from "./AboutPortrait";
import { defaultAboutContent } from "../../data/about-content";

export default function About({ content = defaultAboutContent }) {
  return (
    <Container>
      <section id="about" data-aos="fade-up" className="portfolio-section about-section">
        <div className="about-layout">
          <div className="about-content">
            <header className="section-heading">
              <span className="section-kicker">{content.sectionLabel}</span>
              <h2 className="section-title">{content.heading}</h2>
            </header>
            <div className="about-copy">
              {content.paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
            </div>
          </div>
          <AboutPortrait />
        </div>
      </section>
    </Container>
  );
}
