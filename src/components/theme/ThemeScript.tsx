import Script from "next/script";

const code = `(function(){var root=document.documentElement;try{var stored=localStorage.getItem("portfolio-theme");var dark=stored==="dark"||(stored!=="light"&&window.matchMedia("(prefers-color-scheme: dark)").matches);root.classList.toggle("dark",dark);root.setAttribute("data-theme",dark?"dark":"light");root.style.colorScheme=dark?"dark":"light"}catch(_){var dark=window.matchMedia("(prefers-color-scheme: dark)").matches;root.classList.toggle("dark",dark);root.setAttribute("data-theme",dark?"dark":"light");root.style.colorScheme=dark?"dark":"light"}})()`;

export default function ThemeScript() {
  return (
    <Script id="portfolio-theme-init" strategy="beforeInteractive">
      {code}
    </Script>
  );
}
