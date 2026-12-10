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

const themeInitialization = `try { var storedTheme = localStorage.getItem("portfolio-theme"); var fallbackTheme = location.pathname === "/" ? "dark" : "light"; var theme = storedTheme === "dark" || storedTheme === "light" ? storedTheme : fallbackTheme; document.documentElement.setAttribute("data-theme", theme); } catch (_) { document.documentElement.setAttribute("data-theme", location.pathname === "/" ? "dark" : "light"); }`;

export const metadata: Metadata = {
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
