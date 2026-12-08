import type { Metadata } from "next";
import "aos/dist/aos.css";
import "../index.css";
import AOSInitializer from "../components/aos/AOSInitializer";
import ThemeProvider from "../components/theme/ThemeProvider";

export const metadata: Metadata = {
  title: "Kazi Mayzid | MERN Stack Developer",
  description:
    "Portfolio of Kazi Mayzid, a developer building modern and responsive web applications.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <ThemeProvider>
          <AOSInitializer />
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
