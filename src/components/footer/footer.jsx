import { createElement } from "react";
import Container from "../container/Container";
import whatsApp from "../../assets/whatsapp.png";
import gmail from "../../assets/gmail.png";
import { portfolioSocialLinks } from "../../data/portfolio-links";

export default function Footer() {
  return (
    <footer className="portfolio-footer">
      <Container>
        <div data-aos="fade-up" className="footer-inner">
          <span className="footer-copyright">© 2025 All rights reserved to Kazi Mayzid.</span>
          <div className="footer-socials" aria-label="Social profiles">
            {portfolioSocialLinks.map(({ icon, href, label }) => (
              <a key={label} href={href} target="_blank" rel="noopener noreferrer" aria-label={`${label} profile`}>
                {createElement(icon, { size: 18, "aria-hidden": "true" })}
              </a>
            ))}
          </div>
          <div className="footer-contact">
            <a href="tel:+8801314033280"><img src={whatsApp.src} alt="" aria-hidden="true" />01314033280</a>
            <a href="mailto:kazimayzid.dev@gmail.com"><img src={gmail.src} alt="" aria-hidden="true" />kazimayzid.dev@gmail.com</a>
          </div>
        </div>
      </Container>
    </footer>
  );
}
