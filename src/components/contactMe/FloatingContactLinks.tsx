import Image from "next/image";
import { Send } from "lucide-react";
import whatsappIcon from "@/assets/whatsapp.png";
import { getPublicTelegramUrl, getPublicWhatsAppUrl, type PublicSocialProfile } from "@/data/public-contact";
import styles from "./FloatingContactLinks.module.css";

type Props = { socialLinks: readonly PublicSocialProfile[] };

export default function FloatingContactLinks({ socialLinks }: Props) {
  const whatsappUrl = getPublicWhatsAppUrl(socialLinks);
  const telegramUrl = getPublicTelegramUrl(socialLinks);

  if (!whatsappUrl && !telegramUrl) return null;

  return <nav className={styles.rail} aria-label="Direct contact links">
    <ul className={styles.list}>
      {whatsappUrl && <li>
        <a className={styles.link} href={whatsappUrl} target="_blank" rel="noopener noreferrer" aria-label="Chat on WhatsApp" title="Chat on WhatsApp" data-tooltip="Chat on WhatsApp">
          <Image src={whatsappIcon} width={22} height={22} alt="" aria-hidden="true" />
        </a>
      </li>}
      {telegramUrl && <li>
        <a className={styles.link} href={telegramUrl} target="_blank" rel="noopener noreferrer" aria-label="Message me on Telegram" title="Message me on Telegram" data-tooltip="Message me on Telegram">
          <Send size={20} aria-hidden="true" />
        </a>
      </li>}
    </ul>
  </nav>;
}
