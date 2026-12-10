import Container from "../container/Container";

export default function About() {
  return (
    <Container>
        <section
        id="about"
          data-aos="fade-up"
          className="portfolio-section about-section"
        >
          <header className="section-heading">
            <span className="section-kicker">Get to know me</span>
            <h2 className="section-title">About Me</h2>
          </header>
          <div className="about-copy">
            <p>
              I’m Kazi Mayzid, a passionate MERN Stack Developer focused on
              building modern, responsive, and scalable web applications.
              Skilled in MongoDB, Express.js, React.js, and Node.js, I enjoy
              working across the full stack to deliver seamless digital
              experiences.
            </p>
            <p>
              On the front end, I create clean, interactive interfaces with
              React, often styled using TailwindCSS and managed with Redux. On
              the back end, I rely on Node.js and Express.js to develop robust
              APIs, handle authentication, and ensure efficient server
              performance. With MongoDB, I design flexible and scalable
              databases to keep applications fast and reliable.
            </p>
            <p>
              I’ve worked on projects like e-commerce sites, real-time chat
              apps, and portfolio platforms, which sharpened my skills in
              authentication, deployment, and system design. Beyond coding, I
              value problem-solving, teamwork, and continuous learning. My
              ultimate goal is to create impactful solutions that combine
              creativity, functionality, and performance.
            </p>
          </div>
          <div className="resume-control">
            <button type="button" disabled title="Resume download is not available yet" className="glass-button glass-button-secondary px-[18px] py-[13px] font-medium">
              Download Resume
            </button>
          </div>
        </section>
    </Container>
  );
}
