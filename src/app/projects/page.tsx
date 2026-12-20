import type { Metadata } from "next";
import Navbar from "@/components/navbar/Navbar";
import Footer from "@/components/footer/footer";
import PublicHudBackground from "@/components/background/PublicHudBackground";
import PublicLenisRoot from "@/components/scroll/PublicLenisRoot";
import PublicScrollProgress from "@/components/scroll/PublicScrollProgress";
import Projects from "@/components/projects/Projects";
import { getPublishedProjectsResult } from "@/server/project-data";
import NavigationPageReady from "@/components/navigation-loading/NavigationPageReady";

export const metadata: Metadata = {
  title: "All Projects | Kazi Mayzid",
  description: "Browse published products, experiments, and projects by Kazi Mayzid.",
};

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string | string[] }>;
}) {
  const [{ category }, result] = await Promise.all([searchParams, getPublishedProjectsResult()]);
  const initialCategory = Array.isArray(category) ? category[0] : category;

  return (
    <PublicLenisRoot>
      <PublicScrollProgress />
      <main className="portfolio-site">
        <PublicHudBackground />
        <div className="portfolio-content">
          <Navbar />
          <Projects result={result} page="listing" initialCategory={initialCategory} />
          <Footer />
        </div>
      </main>
      <NavigationPageReady />
    </PublicLenisRoot>
  );
}
