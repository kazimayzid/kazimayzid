import type { Metadata } from "next";
import { Inter, Outfit } from "next/font/google";
import Script from "next/script";
import "aos/dist/aos.css";
import "../index.css";
import AOSInitializer from "../components/aos/AOSInitializer";
import { getPublicSiteUrl } from "@/lib/site-url";

const outfit = Outfit({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-outfit",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter-local",
  display: "swap",
  preload: false,
  fallback: ["Arial", "Noto Sans Bengali", "sans-serif"],
});

export const metadata: Metadata = {
  metadataBase: getPublicSiteUrl(),
  title: "Kazi Mayzid | Full Stack Developer",
  description:
    "Portfolio of Kazi Mayzid, a developer building modern and responsive web applications.",
  icons: { icon: "/favicon.ico" },
  openGraph: {
    title: "Kazi Mayzid | Full Stack Developer",
    description:
      "Portfolio of Kazi Mayzid, a developer building modern and responsive web applications.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <body className={`${outfit.variable} ${inter.variable}`}>
        <Script id="portfolio-theme-init" src="/theme-init.js" strategy="beforeInteractive" />
        <AOSInitializer />
        {children}
      </body>
    </html>
  );
}
