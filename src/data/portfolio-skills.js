import css from "../assets/css.svg";
import html from "../assets/html.svg";
import figma from "../assets/figma.svg";
import js from "../assets/js.svg";
import tailwindcss from "../assets/tailwind-css.svg";
import bootStrap from "../assets/bootstrap.svg";
import react from "../assets/react.svg";
import nextJs from "../assets/nextjs.svg";
import redux from "../assets/redux.svg";
import git from "../assets/git.svg";
import gitHub from "../assets/github.svg";
import nodejs from "../assets/nodejs.svg";
import expressjs from "../assets/express-js.svg";
import mongodb from "../assets/mongodb.png";

export const portfolioSkills = [
  { icon: figma, title: "Figma" },
  { icon: html, title: "Html" },
  { icon: css, title: "CSS" },
  { icon: js, title: "Js", orbFeatured: true },
  { icon: tailwindcss, title: "TailwindCss" },
  { icon: bootStrap, title: "BootStrap" },
  { icon: react, title: "React", orbFeatured: true },
  { icon: nextJs, title: "NextJs", orbFeatured: true },
  { icon: redux, title: "Redux" },
  { icon: git, title: "Git" },
  { icon: gitHub, title: "GitHub" },
  { icon: nodejs, title: "Nodejs" },
  { icon: expressjs, title: "Expressjs" },
  { icon: mongodb, title: "Mongodb" },
];

export const heroOrbSkills = portfolioSkills.filter((skill) => skill.orbFeatured);
