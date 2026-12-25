import { createElement } from "react";
import { Facebook, Github, Globe, Instagram, Link2, Linkedin, Mail, MessageCircle, Send, Twitter, Youtube, type LucideIcon } from "lucide-react";
import FooterReveal from "./FooterReveal";
import PublicLink from "@/components/navbar/PublicLink";
import { publicNavigationHref } from "@/data/public-navigation";
import NavbarBrand from "@/components/navbar/NavbarBrand";
import { defaultFooterSettings } from "@/lib/footer/schema";
import { getFooterSettings, getPublicFooterData, type PublicFooterSocialLink } from "@/server/footer-settings";

const socialIcons: Record<string, LucideIcon> = {
  github: Github, linkedin: Linkedin, email: Mail, x: Twitter, instagram: Instagram,
  youtube: Youtube, facebook: Facebook, telegram: Send, whatsapp: MessageCircle, website: Globe, other: Link2,
};

export function SocialProfiles({ links }: { links: PublicFooterSocialLink[] }) {
  return <div className="footer-socials" aria-label="Social profiles">
    {links.map(({ platform, href, label }) => {
      const Icon = socialIcons[platform] ?? Link2;
      const external = href.startsWith("https://");
      return <a key={platform + "-" + label} href={href} target={external ? "_blank" : undefined} rel={external ? "noopener noreferrer" : undefined} aria-label={label + " profile"}>
        {createElement(Icon, { size: 18, "aria-hidden": true })}
      </a>;
    })}
  </div>;
}

export default async function Footer({ socialLinks, showAboutTeaser = false, hideCta = false, reveal = false }: { reveal?: boolean; showAboutTeaser?: boolean; hideCta?: boolean; socialLinks?: PublicFooterSocialLink[] }) {
  let settings = defaultFooterSettings;
  let profiles = socialLinks;
  try {
    if (profiles) settings = await getFooterSettings();
    else {
      const data = await getPublicFooterData();
      settings = data.settings;
      profiles = data.socialLinks;
    }
  } catch {
    settings = defaultFooterSettings;
    profiles = [];
  }
  if (!settings.enabled) return null;
  const copyright = settings.includeCurrentYear
    ? "© " + new Date().getFullYear() + " " + settings.copyrightText
    : settings.copyrightText;

  const destination = (url: string) => url === "/#about" && !showAboutTeaser ? "/about" : url;
  const footer = <footer className="portfolio-footer">
    {!hideCta && settings.ctaEnabled && <section className="footer-cta-wrap" aria-labelledby="footer-cta-heading">
      <div className="footer-cta-panel">
        <span className="footer-cta-glow" aria-hidden="true" />
        <div className="footer-cta-copy">
          <span className="footer-eyebrow">HAVE A PROJECT IN MIND?</span>
          <h2 id="footer-cta-heading">{settings.ctaHeading}</h2>
          <p>{settings.ctaDescription}</p>
        </div>
        <PublicLink className="footer-cta-button" href={destination(settings.ctaDestination)}>{settings.ctaButtonLabel}<span aria-hidden="true">↗</span></PublicLink>
      </div>
    </section>}
    {settings.mainVisible && <div className="footer-main">
      <section className="footer-brand-column" aria-label="About this portfolio">
        <PublicLink className="footer-brand-link" href="/" aria-label="Kazi Mayzid home"><NavbarBrand /></PublicLink>
        {settings.brandDescription && <p>{settings.brandDescription}</p>}
      </section>
      {settings.navigationEnabled && <nav className="footer-navigation" aria-label="Footer navigation">
        <h2>Explore</h2>
        <ul>{settings.navigationLinks.filter((link) => link.visible).map((link) => <li key={link.id}><PublicLink href={publicNavigationHref(link.href)}>{link.label}</PublicLink></li>)}</ul>
      </nav>}
      {settings.socialEnabled && <section className="footer-connect" aria-labelledby="footer-connect-heading">
        <h2 id="footer-connect-heading">Connect</h2>
        {profiles && profiles.length > 0 ? <SocialProfiles links={profiles} /> : <p className="footer-no-social">Add visible profiles in Hero &amp; Social settings.</p>}
      </section>}
    </div>}
    <div className="footer-bottom">
      <p className="footer-copyright">{copyright}</p>
      {settings.creditVisible && settings.creditText && <p className="footer-credit">{settings.creditText}</p>}
    </div>
  </footer>;
  return reveal ? <FooterReveal>{footer}</FooterReveal> : footer;
}
