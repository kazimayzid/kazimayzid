import About from "../components/about/About";
import BackToTop from "../components/backToTop/BackToTop";
import Banner from "../components/banner/Banner";
import ContactMe from "../components/contactMe/ContactMe";
import Footer from "../components/footer/footer";
import Navbar from "../components/navbar/Navbar";
import Projects from "../components/projects/Projects";
import Scroll from "../components/scroll/Scroll";
import Services from "../components/services/Services";
import PublicHudBackground from "../components/background/PublicHudBackground";
import { getPublishedProjects } from "@/server/project-data";
import { getPublicHeroSettings } from "@/server/hero-settings";
import { getPublicAboutContent } from "@/server/about-content";
import PublicLenisRoot from "@/components/scroll/PublicLenisRoot";
import PublicScrollProgress from "@/components/scroll/PublicScrollProgress";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [projects, heroSettings, aboutContent] = await Promise.all([
    getPublishedProjects(),
    getPublicHeroSettings(),
    getPublicAboutContent(),
  ]);
  return (
    <PublicLenisRoot>
      <PublicScrollProgress />
      <main className="portfolio-site">
        <PublicHudBackground />
        <div className="portfolio-content">
          <Navbar />
          <Banner settings={heroSettings} />
          <About content={aboutContent} />
          <Scroll />
          <Projects projects={projects} />
          <Services />
          <ContactMe />
          <Footer />
          <BackToTop />
        </div>
      </main>
    </PublicLenisRoot>
  );
}
