import About from "../components/about/About";
import Banner from "../components/banner/Banner";
import ContactMe from "../components/contactMe/ContactMe";
import Footer from "../components/footer/footer";
import Navbar from "../components/navbar/Navbar";
import ProjectsSection from "@/components/projects/ProjectsSection";
import ProjectsLoading from "@/components/projects/ProjectsLoading";
import { Suspense } from "react";
import SkillsSection from "@/components/SkillsSection";
import ServicesSection from "@/components/services/ServicesSection";
import PublicHudBackground from "../components/background/PublicHudBackground";
import { getPublicHeroSettings } from "@/server/hero-settings";
import { getPublicAboutContent } from "@/server/about-content";
import PublicLenisRoot from "@/components/scroll/PublicLenisRoot";
import PublicScrollProgress from "@/components/scroll/PublicScrollProgress";
import FloatingContactLinks from "@/components/contactMe/FloatingContactLinks";
import NavigationPageReady from "@/components/navigation-loading/NavigationPageReady";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [heroSettings, aboutContent] = await Promise.all([
    getPublicHeroSettings(),
    getPublicAboutContent(),
  ]);
  return (
    <PublicLenisRoot>
      <PublicScrollProgress />
      <main className="portfolio-site">
        <PublicHudBackground />
        <FloatingContactLinks socialLinks={heroSettings.socialLinks} />
        <div className="portfolio-content">
          <Navbar showAboutTeaser={aboutContent.details?.showTeaser} />
          <Banner settings={heroSettings} />
          <About content={aboutContent} />
          <SkillsSection />
          <Suspense fallback={<ProjectsLoading />}><ProjectsSection /></Suspense>
          <ServicesSection />
          <ContactMe socialLinks={heroSettings.socialLinks} />
          <Footer reveal showAboutTeaser={aboutContent.details?.showTeaser} socialLinks={heroSettings.socialLinks} />
        </div>
      </main>
      <NavigationPageReady />
    </PublicLenisRoot>
  );
}
