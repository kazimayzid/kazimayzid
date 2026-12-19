"use client";

import Script from "next/script";

export default function ThemeScript() {
  // Next renders this beforeInteractive script into the initial HTML. It has
  // already run before hydration, so rendering the script again on the client
  // is unnecessary and triggers React 19's script-in-a-component warning.
  if (typeof window !== "undefined") return null;

  return <Script id="portfolio-theme-init" src="/theme-init.js" strategy="beforeInteractive" />;
}
