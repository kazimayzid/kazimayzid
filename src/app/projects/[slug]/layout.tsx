import type { ReactNode } from "react";
import Navbar from "@/components/navbar/Navbar";
import Footer from "@/components/footer/footer";
import PublicHudBackground from "@/components/background/PublicHudBackground";
import PublicLenisRoot from "@/components/scroll/PublicLenisRoot";
import PublicScrollProgress from "@/components/scroll/PublicScrollProgress";
import NavigationPageReady from "@/components/navigation-loading/NavigationPageReady";
import styles from "@/components/projects/ProjectDetails.module.css";

export default function ProjectDetailsLayout({ children }: { children: ReactNode }) {
  return <PublicLenisRoot>
    <PublicScrollProgress />
    <main className={`portfolio-site ${styles.site}`}>
      <PublicHudBackground />
      <div className={`portfolio-content ${styles.content}`}>
        <Navbar />
        {children}
        <Footer />
      </div>
    </main>
    <NavigationPageReady />
  </PublicLenisRoot>;
}
