import Container from "../container/Container";

export default function ContactMe() {
  return (
    <Container>
      <section id="contact" data-aos="fade-up" className="portfolio-section contact-section">
        <header className="section-heading">
          <span className="section-kicker">Lets work together</span>
          <h2 className="section-title">Get In Touch</h2>
        </header>
        <div className="glass-card contact-panel">
          <div className="contact-details">
            <a href="tel:+8801314033280">01314033280</a>
            <a href="mailto:kazimayzid.dev@gmail.com">kazimayzid.dev@gmail.com</a>
          </div>
          <div className="contact-fields" role="group" aria-label="Contact form">
            <div className="contact-field">
              <label htmlFor="name">Name</label>
              <input type="text" id="name" className="glass-control" placeholder=" " />
            </div>
            <div className="contact-field">
              <label htmlFor="email">Email</label>
              <input type="email" id="email" className="glass-control" placeholder=" " />
            </div>
            <div className="contact-field">
              <label htmlFor="message">Your message</label>
              <textarea id="message" rows="4" className="glass-control" placeholder="Write your message here..." />
            </div>
            <button type="button" className="glass-button glass-button-primary contact-submit">Get in Touch</button>
          </div>
        </div>
      </section>
    </Container>
  );
}
