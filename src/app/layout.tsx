import type { Metadata } from "next";
import { Outfit } from "next/font/google";
import "aos/dist/aos.css";
import "../index.css";
import AOSInitializer from "../components/aos/AOSInitializer";
import ThemeScript from "../components/theme/ThemeScript";

const outfit = Outfit({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
  variable: "--font-outfit",
  display: "swap",
});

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
        <ThemeScript />
        <AOSInitializer />
        {children}
      </body>
    </html>
  );
}
