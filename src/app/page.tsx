import About from "../components/about/About";
import BackToTop from "../components/backToTop/BackToTop";
import Banner from "../components/banner/Banner";
import ContactMe from "../components/contactMe/ContactMe";
import Footer from "../components/footer/footer";
import Navbar from "../components/navbar/Navbar";
import Projects from "../components/projects/Projects";
import Scroll from "../components/scroll/Scroll";
import Services from "../components/services/Services";
import { getPublishedProjects } from "@/server/project-data";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const projects = await getPublishedProjects();
  return (
    <main className="bg-bg overflow-hidden">
      <Navbar />
      <Banner />
      <About />
      <Scroll />
      <Projects projects={projects} />
      <Services />
      <ContactMe />
      <Footer />
      <BackToTop />
    </main>
  );
}
