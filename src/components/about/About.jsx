import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import Container from "../container/Container";
import { defaultDetails } from "@/lib/about/schema";
import styles from "./About.module.css";

export default function About({ content }) {
  const details = content.details ?? defaultDetails;
  if (!details.showTeaser) return null;
  return <Container>
    <section id="about" aria-labelledby="about-teaser" className={styles.callout} data-aos="fade-up" data-aos-offset="30">
      <div>
        <h2 id="about-teaser">{details.teaserHeading}</h2>
        <p>{details.teaserDescription}</p>
      </div>
      <Link className={styles.action} href="/about">{details.teaserLabel}<ArrowUpRight aria-hidden size={19} /></Link>
    </section>
  </Container>;
}
