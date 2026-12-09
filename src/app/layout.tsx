import type { Metadata } from "next";
import { Outfit } from "next/font/google";
import Script from "next/script";
import "aos/dist/aos.css";
import "../index.css";
import AOSInitializer from "../components/aos/AOSInitializer";

const outfit = Outfit({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
  variable: "--font-outfit",
  display: "swap",
});

const themeInitialization = `try { var theme = localStorage.getItem("portfolio-theme"); document.documentElement.setAttribute("data-theme", theme === "dark" ? "dark" : "light"); } catch (_) { document.documentElement.setAttribute("data-theme", "light"); }`;

export const metadata: Metadata = {
  title: "Kazi Mayzid | MERN Stack Developer",
  description:
    "Portfolio of Kazi Mayzid, a developer building modern and responsive web applications.",
  icons: { icon: "/favicon.ico" },
  openGraph: {
    title: "Kazi Mayzid | MERN Stack Developer",
    description:
      "Portfolio of Kazi Mayzid, a developer building modern and responsive web applications.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-theme="light" suppressHydrationWarning>
      <body className={outfit.variable}>
        <Script id="portfolio-theme-init" strategy="beforeInteractive">
          {themeInitialization}
        </Script>
        <AOSInitializer />
        {children}
      </body>
    </html>
  );
}
