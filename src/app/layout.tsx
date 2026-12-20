import type { Metadata } from "next";
import "aos/dist/aos.css";
import "@fontsource-variable/outfit/wght.css";
import "@fontsource-variable/inter/wght.css";
import "../index.css";
import AOSInitializer from "../components/aos/AOSInitializer";
import { getPublicSiteUrl } from "@/lib/site-url";
import ThemeScript from "@/components/theme/ThemeScript";
import NavigationLoadingProvider from "@/components/navigation-loading/NavigationLoadingProvider";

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
      <body>
        <ThemeScript />
        <AOSInitializer />
        <NavigationLoadingProvider>{children}</NavigationLoadingProvider>
      </body>
    </html>
  );
}
