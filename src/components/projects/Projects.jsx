"use client";

import Particles from "../../ui/Particles";
import Container from "../container/Container";
import chatApp from "../../assets/chattingApp.png";
import innovate from "../../assets/innovate.png";
import petroil from "../../assets/petroil.png";
import finsweet from "../../assets/finsweet.png";
import { Github, Link } from "lucide-react";
export default function Projects() {
  const projects = [
    {
      title: "A chatting application",
      desc: "A chatting application with many features like send friend request, accept or reject friend request, make friends and also block your friends. You can create group, add friends to your group, remove member.",
      gitlink: "https://github.com/kazimayzid/Chatting-app",
      livelink: "https://chatting-app-nine-mu.vercel.app/",
      img: chatApp,
      tags: ["React", "Tailwind", "Firebase", "Redux", "Motion"],
      animation: "fade-left"
    },
    {
      title: "Innovate",
      desc: "",
      gitlink: "https://github.com/kazimayzid/innovate-by-react-",
      livelink: "https://innovate-by-react.vercel.app/",
      img: innovate,
      tags: ["React", "Tailwind"],
      animation: "fade-right"
    },
    {
      title: "Petroil",
      desc: "",
      gitlink: "https://github.com/kazimayzid/Petroil-",
      livelink: "https://petroil-tau.vercel.app/",
      img: petroil,
      tags: ["React", "Tailwind", "Redux"],
      animation: "fade-left"
    },
    {
      title: "Finsweet",
      desc: "",
      gitlink: "https://github.com/kazimayzid/finsweet",
      livelink: "https://finsweet-ashen-sigma.vercel.app/",
      img: finsweet,
      tags: ["React", "Tailwind"],
      animation: "fade-right"
    },
  ];
  return (
    <>
      <div id="projects" className="relative w-screen px-1 md:px-0 md:w-full h-[1850px] md:h-[1200px] mt-10 md:mt-[150px]" data-aos="fade-up">
        <div className="absolute inset-0 z-0 bg-transparent">
          <Particles
            particleColors={["#524453", "#54578585"]}
            particleCount={200}
            particleSpread={10}
            speed={0.1}
            particleBaseSize={100}
            moveParticlesOnHover={true}
            alphaParticles={false}
            disableRotation={false}
          />
        </div>

        <div className="absolute inset-0 z-10 bg-transparent">
          <Container>
            <div className="text-center w-screen md:w-full ">
              <h2 className="font-inter font-extrabold text-[28px] md:text-[45px] text-headingColor">
                Projects
              </h2>
              <span className="text-gradient font-poppins font-semibold text-[14px] mb-[40px]">
                Some of my Work
              </span>
            </div>
            {projects.map((item, i) => (
              <article
                data-aos={item.animation}
                key={i}
                className="md:flex gap-x-[50px] mt-15 items-center justify-center "
              >
                <div className="w-screen md:w-[35%] h-[200px] rounded-[10px] overflow-hidden cursor-pointer md:px-0 px-5">
                  <img
                    className="w-screen md:w-full h-full object-cover rounded-xl object-center 
               transform transition duration-300 hover:scale-105 "
                    src={item.img.src}
                    alt={`${item.title} project preview`}
                  />
                </div>
                <div className= "w-screen md:w-[65%] text-center md:text-start md:px-0 px-1">
                  <h3 className="font-inter font-bold text-navtext text-[30px]">
                    {item.title}
                  </h3>
                  <p className="font-poppins font-normal text-detailsColor mt-5">
                    {item.desc}
                  </p>
                  <div className="mt-5 md:flex gap-x-7 items-center ">
                    <div className="md:mb-0 mb-4 flex items-center justify-center md:justify-start gap-x-3 ">
                      <a href={item.livelink} target="_blank" rel="noopener noreferrer" aria-label={`Open ${item.title} live project in a new tab`}>
                        <Link aria-hidden="true" className="text-navtext hover:text-headingColor duration-300 cursor-pointer" />
                      </a>
                      <a href={item.gitlink} target="_blank" rel="noopener noreferrer" aria-label={`View ${item.title} source on GitHub in a new tab`}>
                        <Github aria-hidden="true" className="text-navtext hover:text-headingColor duration-300 cursor-pointer" />
                      </a>
                    </div>

                    <div className="flex flex-wrap gap-y-2 gap-x-2 md:w-full w-screen justify-center md:justify-start">
                      {item.tags.map((tag, tagIndex) => (
                        <span key={`${item.title}-${tag}-${tagIndex}`} className="font-poppins font-normal text-[14px] text-navtext border-[1px] border-borderColor px-4 py-0.5 hover:bg-bghover cursor-pointer hover:text-bg duration-300 rounded-full">
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </Container>
        </div>
      </div>
    </>
  );
}
