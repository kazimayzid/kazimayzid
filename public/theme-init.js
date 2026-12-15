(function () {
  var root = document.documentElement;
  var stored = null;

  try {
    stored = localStorage.getItem("portfolio-theme");
  } catch {
    // Continue with the system preference when storage is unavailable.
  }

  var dark = stored === "dark" ||
    (stored !== "light" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  var theme = dark ? "dark" : "light";

  root.classList.toggle("dark", dark);
  root.setAttribute("data-theme", theme);
  root.style.colorScheme = theme;
})();
