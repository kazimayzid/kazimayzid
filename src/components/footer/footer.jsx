import { createElement } from "react";
import Container from "../container/Container";
import whatsApp from "../../assets/whatsapp.png";
import gmail from "../../assets/gmail.png";
import { portfolioSocialLinks } from "../../data/portfolio-links";
import { buildEmailUrl, buildTelephoneUrl, publicContactConfig } from "../../data/public-contact";

export default function Footer() {
  const telephoneUrl = buildTelephoneUrl(publicContactConfig.phoneNumber);
  const emailUrl = buildEmailUrl(publicContactConfig.emailAddress);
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
            {telephoneUrl && <a href={telephoneUrl}><img src={whatsApp.src} alt="" aria-hidden="true" />{publicContactConfig.phoneDisplay}</a>}
            {emailUrl && <a href={emailUrl}><img src={gmail.src} alt="" aria-hidden="true" />{publicContactConfig.emailAddress}</a>}
          </div>
        </div>
      </Container>
    </footer>
  );
}
