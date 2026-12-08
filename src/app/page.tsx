import About from "../components/about/About";
import BackToTop from "../components/backToTop/BackToTop";
import Banner from "../components/banner/Banner";
import ContactMe from "../components/contactMe/ContactMe";
import Footer from "../components/footer/footer";
import Navbar from "../components/navbar/Navbar";
import Projects from "../components/projects/Projects";
import Scroll from "../components/scroll/Scroll";
import Services from "../components/services/Services";

export default function HomePage() {
  return (
    <main className="bg-bg overflow-hidden">
      <Navbar />
      <Banner />
      <About />
      <Scroll />
      <Projects />
      <Services />
      <ContactMe />
      <Footer />
      <BackToTop />
    </main>
  );
}
