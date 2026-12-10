import Container from "../container/Container";
import frontend from "../../assets/frontEnd.png";
import webDev from "../../assets/web-development.png";
import backEnd from "../../assets/backend.png";
import dataBase from "../../assets/database.png";
export default function Services() {
  const serviceData = [
    {
      img: webDev,
      heading: "Web Application Development",
      details:
        "I offer custom web application development using the MERN stack (MongoDB, Express, React, Node.js). I build secure, scalable, and feature-rich applications tailored to your business needs. From planning to deployment, I ensure clean code, seamless functionality, and responsive design for a smooth user experience on all devices.",
      animation: "fade-down",
      duration: 1000,
    },
    {
      img: frontend,
      heading: "Frontend Development",
      details:
        "I provide professional frontend development services using modern technologies like React, Tailwind CSS, and Bootstrap. I create clean, responsive, and user-friendly interfaces that adapt to all devices. My focus is on speed, usability, and design consistency to ensure a smooth user experience across web applications and websites.",
      animation: "fade-up",
      duration: 1400,
    },
    {
      img: backEnd,
      heading: "Backend Development",
      details:
        "I provide backend development services using Node.js and Express to build secure, fast, and scalable server-side applications. My services include RESTful API development, authentication, database integration with MongoDB, and performance optimization. I ensure reliable backend systems that power your web applications and deliver a seamless user experience.",
      animation: "fade-down",
      duration: 1800,
    },
    {
      img: dataBase,
      heading: "Database Management",
      details:
        "I provide professional database management services using MongoDB. From designing and structuring databases to integrating them with applications, I ensure data security, scalability, and optimized performance. My services include CRUD operations, indexing, aggregation, and backups to keep your application running smoothly with reliable and well-organized data handling.",
      animation: "fade-up",
      duration: 2200,
    },
  ];
  return (
    <Container>
      <section id="services" className="portfolio-section services-section">
        <header className="section-heading">
          <span className="section-kicker">My Services</span>
          <h2 className="section-title">What I do</h2>
        </header>
        <div className="service-grid">
          {serviceData.map((item) => (
            <article
              data-aos={item.animation}
              data-aos-duration={item.duration}
              key={item.heading}
              className="glass-card service-card"
            >
              <div className="service-icon">
                <img src={item.img.src} alt="" aria-hidden="true" />
              </div>
              <h3 className="service-title">{item.heading}</h3>
              <div className="service-divider" />
              <p className="service-description">{item.details}</p>
            </article>
          ))}
        </div>
      </section>
    </Container>
  );
}
