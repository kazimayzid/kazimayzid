import Particles from "../../ui/Particles";
import Container from "../container/Container";
import { Github, Link } from "lucide-react";
export default function Projects({ projects }) {
  return (
    <>
      <div id="projects" className="relative w-screen px-1 md:px-0 md:w-full min-h-[600px] mt-10 md:mt-[150px]" data-aos="fade-up">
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
            {projects.length === 0 && <p className="mt-12 text-center font-poppins text-detailsColor">No published projects are available yet.</p>}
            {projects.map((item, i) => (
              <article
                data-aos={i % 2 === 0 ? "fade-left" : "fade-right"}
                key={item.slug}
                className="md:flex gap-x-[50px] mt-15 items-center justify-center "
              >
                <div className="w-screen md:w-[35%] h-[200px] rounded-[10px] overflow-hidden cursor-pointer md:px-0 px-5">
                  {item.imageUrl ? <img
                      className="w-screen md:w-full h-full object-cover rounded-xl object-center transform transition duration-300 hover:scale-105"
                      src={item.imageUrl}
                      alt={`${item.title} project preview`}
                      loading="lazy"
                    /> : <div aria-label={`${item.title} project has no cover image`} className="grid h-full place-items-center rounded-xl border border-borderColor text-detailsColor">{item.title}</div>}
                </div>
                <div className= "w-screen md:w-[65%] text-center md:text-start md:px-0 px-1">
                  <h3 className="font-inter font-bold text-navtext text-[30px]">
                    {item.title}
                  </h3>
                  {(item.shortDescription || item.fullDescription) && <p className="font-poppins font-normal text-detailsColor mt-5">{item.shortDescription || item.fullDescription}</p>}
                  <div className="mt-5 md:flex gap-x-7 items-center ">
                    <div className="md:mb-0 mb-4 flex items-center justify-center md:justify-start gap-x-3 ">
                      {item.liveUrl && <a href={item.liveUrl} target="_blank" rel="noopener noreferrer" aria-label={`Open ${item.title} live project in a new tab`}>
                        <Link aria-hidden="true" className="text-navtext hover:text-headingColor duration-300 cursor-pointer" />
                      </a>}
                      {item.repositoryUrl && <a href={item.repositoryUrl} target="_blank" rel="noopener noreferrer" aria-label={`View ${item.title} source repository in a new tab`}>
                        <Github aria-hidden="true" className="text-navtext hover:text-headingColor duration-300 cursor-pointer" />
                      </a>}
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
