import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Download, GraduationCap } from "lucide-react";
import Navbar from "@/components/navbar/Navbar";
import Footer, { SocialProfiles } from "@/components/footer/footer";
import PublicHudBackground from "@/components/background/PublicHudBackground";
import PublicLenisRoot from "@/components/scroll/PublicLenisRoot";
import PublicScrollProgress from "@/components/scroll/PublicScrollProgress";
import NavigationPageReady from "@/components/navigation-loading/NavigationPageReady";
import ProfilePhoto from "@/components/about/ProfilePhoto";
import styles from "@/components/about/About.module.css";
import { defaultDetails } from "@/lib/about/schema";
import { getPublicSiteUrl } from "@/lib/site-url";
import { getPublicHeroSettings } from "@/server/hero-settings";
import { getPublicAboutContent } from "@/server/about-content";

export const dynamic = "force-dynamic";
const site = getPublicSiteUrl();
export const metadata: Metadata = {
  title: "About Kazi Mayzid | Full-stack Developer",
  description: "Get to know Kazi Mayzid, his background, approach to web development and current interests.",
  ...(site ? { alternates: { canonical: new URL("/about", site) } } : {}),
};

export default async function AboutPage() {
  const [content, { socialLinks, cvAvailable }] = await Promise.all([getPublicAboutContent(), getPublicHeroSettings()]);
  const d = content.details ?? defaultDetails;
  const education = d.education.filter(entry => entry.visible);
  const facts = [["Full name", d.fullName], ["Location", d.location], ["Professional focus", d.focus || d.title],
    ["Languages", d.languages], ["Interests", d.interests]];
  const chapters = [["Learning milestones", d.milestones], ["Current focus", d.currentFocus], ["Looking ahead", d.goals]];

  return <PublicLenisRoot>
    <PublicScrollProgress />
    <main className="portfolio-site">
      <PublicHudBackground />
      <div className="portfolio-content">
        <Navbar />
        <article className={styles.page}>
          <header className={styles.hero}>
            <div className={styles.photo}><ProfilePhoto key={d.photoId} custom={!!d.photoId} name={d.fullName} /></div>
            <div>
              <span className="section-kicker">{content.sectionLabel}</span>
              <h1>{d.fullName}</h1>
              <strong>{d.title}</strong>
              <p>{d.intro}</p>
            </div>
          </header>
          <div className={styles.columns}>
            <div className={styles.story}>
              <section className={styles.panel}>
                <h2>At a glance</h2>
                <dl>{facts.map(([label, value]) => value && <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
              </section>
              {education.length > 0 && <section className={styles.panel}>
                <h2>Education</h2>
                <ol>{education.map((entry, index) => <li key={index}>
                  <GraduationCap size={20} aria-hidden />
                  <div><h3>{entry.degree}</h3>
                    <strong>{[entry.institution, entry.subject].filter(Boolean).join(" · ")}</strong>
                    {(entry.period || entry.status) && <p>{[entry.period, entry.status].filter(Boolean).join(" · ")}</p>}
                    {entry.description && <p>{entry.description}</p>}
                  </div>
                </li>)}</ol>
              </section>}
              <section className={styles.journey}>
                <h2>{content.heading}</h2>
                {d.journeyIntro && <p>{d.journeyIntro}</p>}
                {content.paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
                {d.highlight && <blockquote>{d.highlight}</blockquote>}
                {chapters.map(([heading, copy]) => copy && <div key={heading}><h3>{heading}</h3><p>{copy}</p></div>)}
              </section>
              {d.showBeyond && d.beyond && <section className={styles.panel}><h2>Beyond coding</h2><p>{d.beyond}</p></section>}
            </div>
            {(socialLinks.length > 0 || cvAvailable) && <aside className={styles.sidebar}>
              {socialLinks.length > 0 && <section className={styles.panel}><h2>Connect with me</h2><SocialProfiles links={socialLinks} /></section>}
              {cvAvailable && <section className={styles.panel}>
                <span className="section-kicker">PDF</span>
                <h2>My résumé</h2><p>Download a copy of my background and skills to keep or share.</p>
                <a className={styles.action} href="/api/cv/download"><Download size={18} aria-hidden />Download CV</a>
              </section>}
            </aside>}
          </div>
          <section className={styles.callout}>
            <div><h2>Let’s Connect</h2><p>Have an idea, opportunity, or project in mind? I’d be happy to hear from you.</p></div>
            <Link className={styles.action} href="/#contact">Get in Touch <ArrowUpRight size={19} aria-hidden /></Link>
          </section>
        </article>
        <Footer socialLinks={socialLinks} hideCta />
      </div>
    </main>
    <NavigationPageReady />
  </PublicLenisRoot>;
}
