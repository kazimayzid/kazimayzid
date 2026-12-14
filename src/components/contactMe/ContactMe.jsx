import Container from "../container/Container";
import { ArrowUpRight, Send } from "lucide-react";
import whatsApp from "../../assets/whatsapp.png";
import { buildEmailUrl, buildTelephoneUrl, buildWhatsAppUrl, getPublicTelegramUrl, publicContactConfig } from "../../data/public-contact";

export default function ContactMe({ socialLinks = [] }) {
  const whatsappUrl = buildWhatsAppUrl(publicContactConfig.whatsappNumber, publicContactConfig.whatsappPrefilledMessage);
  const telephoneUrl = buildTelephoneUrl(publicContactConfig.phoneNumber);
  const emailUrl = buildEmailUrl(publicContactConfig.emailAddress);
  const telegramUrl = getPublicTelegramUrl(socialLinks);

  return (
    <Container>
      <section id="contact" data-aos="fade-up" className="portfolio-section contact-section">
        <header className="section-heading">
          <span className="section-kicker">Get in touch</span>
          <h2 className="section-title">Let's work together.</h2>
          <p className="section-subtitle">Have a project in mind, a job opportunity, or just want to connect? I'd love to hear from you.</p>
        </header>
        <div className="glass-card contact-panel">
          <div className="contact-details">
            <h3 className="contact-options-title">Choose how to connect</h3>
            <div className="contact-options">
              <div className="contact-option glass-surface">
                <div className="contact-option-icon"><img src={whatsApp.src} alt="" aria-hidden="true" /></div>
                <div className="contact-option-copy">
                  <h4>WhatsApp</h4>
                  <p>Start a direct chat with a prefilled introduction.</p>
                  {whatsappUrl ? (
                    <a className="contact-option-link" href={whatsappUrl} target="_blank" rel="noopener noreferrer" aria-label="Start a WhatsApp chat with Kazi Mayzid">
                      Chat on WhatsApp <ArrowUpRight size={15} aria-hidden="true" />
                    </a>
                  ) : <span className="contact-option-unavailable">WhatsApp contact is not available yet.</span>}
                </div>
              </div>
              <div className="contact-option glass-surface">
                <div className="contact-option-icon contact-option-icon-telegram"><Send size={20} aria-hidden="true" /></div>
                <div className="contact-option-copy">
                  <h4>Telegram</h4>
                  <p>Send a message to my personal Telegram profile.</p>
                  {telegramUrl ? (
                    <a className="contact-option-link" href={telegramUrl} target="_blank" rel="noopener noreferrer" aria-label="Open Kazi Mayzid's Telegram profile">
                      Message on Telegram <ArrowUpRight size={15} aria-hidden="true" />
                    </a>
                  ) : <span className="contact-option-unavailable">Telegram contact is not available yet.</span>}
                </div>
              </div>
            </div>
            <p className="contact-email-fallback">
              Prefer email or phone? {emailUrl && <a href={emailUrl}>{publicContactConfig.emailAddress}</a>}
              {telephoneUrl && <> · <a href={telephoneUrl}>Call {publicContactConfig.phoneDisplay}</a></>}
            </p>
          </div>
          <div className="contact-form" role="group" aria-labelledby="contact-form-title" aria-describedby="contact-form-status">
            <h3 id="contact-form-title" className="contact-options-title">Send a message</h3>
            <fieldset className="contact-fields" disabled>
              <legend className="contact-visually-hidden">Contact form fields</legend>
              <div className="contact-field">
                <label htmlFor="contact-name">Full name</label>
                <input type="text" id="contact-name" name="name" className="glass-control" placeholder="Your name" autoComplete="name" required />
              </div>
              <div className="contact-field">
                <label htmlFor="contact-email">Email address</label>
                <input type="email" id="contact-email" name="email" className="glass-control" placeholder="you@example.com" autoComplete="email" required />
              </div>
              <div className="contact-field">
                <label htmlFor="contact-inquiry">Inquiry type</label>
                <select id="contact-inquiry" name="inquiryType" className="glass-control" required defaultValue="">
                  <option value="" disabled>Select an inquiry type</option>
                  <option>Job Opportunity</option>
                  <option>Freelance Project</option>
                  <option>Collaboration</option>
                  <option>General Inquiry</option>
                  <option>Other</option>
                </select>
              </div>
              <div className="contact-field">
                <label htmlFor="contact-message">Message</label>
                <textarea id="contact-message" name="message" rows="4" className="glass-control" placeholder="Tell me a little about what you have in mind." required />
              </div>
              <button type="button" className="glass-button glass-button-primary contact-submit" disabled>Send message</button>
            </fieldset>
            <p id="contact-form-status" className="contact-form-status" role="status">Contact form submissions are coming in Phase 2. Please use the email or phone contact shown here.</p>
          </div>
        </div>
      </section>
    </Container>
  );
}
