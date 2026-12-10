-- Seed the existing public About content as the published version.
-- Never replace an About setting that an administrator has already created.
INSERT INTO "site_settings" ("id", "key", "value", "createdAt", "updatedAt")
VALUES (
  'public-about-content-v1',
  'publicAbout',
  '{"published":{"sectionLabel":"Get to know me","heading":"About Me","paragraphs":["I’m Kazi Mayzid, a passionate MERN Stack Developer focused on building modern, responsive, and scalable web applications. Skilled in MongoDB, Express.js, React.js, and Node.js, I enjoy working across the full stack to deliver seamless digital experiences.","On the front end, I create clean, interactive interfaces with React, often styled using TailwindCSS and managed with Redux. On the back end, I rely on Node.js and Express.js to develop robust APIs, handle authentication, and ensure efficient server performance. With MongoDB, I design flexible and scalable databases to keep applications fast and reliable.","I’ve worked on projects like e-commerce sites, real-time chat apps, and portfolio platforms, which sharpened my skills in authentication, deployment, and system design. Beyond coding, I value problem-solving, teamwork, and continuous learning. My ultimate goal is to create impactful solutions that combine creativity, functionality, and performance."]},"draft":null}'::jsonb,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
)
ON CONFLICT ("key") DO NOTHING;
