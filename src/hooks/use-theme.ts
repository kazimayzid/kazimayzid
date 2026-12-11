"use client";

import { useCallback, useEffect, useState } from "react";

export type Theme = "light" | "dark";

const KEY = "portfolio-theme";

function readStored(): Theme | null {
  try {
    const value = localStorage.getItem(KEY);
    return value === "dark" || value === "light" ? value : null;
  } catch {
    return null;
  }
}

function apply(theme: Theme) {
  const root = document.documentElement;
  root.classList.toggle("dark", theme === "dark");
  root.setAttribute("data-theme", theme);
  root.style.colorScheme = theme;
}

export function useTheme() {
  const [theme, setThemeState] = useState<Theme | undefined>(undefined);

  useEffect(() => {
    const current = document.documentElement.getAttribute("data-theme");
    setThemeState(current === "dark" ? "dark" : "light");

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onSystemChange = (event: MediaQueryListEvent) => {
      if (readStored()) return;
      const nextTheme: Theme = event.matches ? "dark" : "light";
      apply(nextTheme);
      setThemeState(nextTheme);
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === KEY && (event.newValue === "dark" || event.newValue === "light")) {
        apply(event.newValue);
        setThemeState(event.newValue);
      }
    };

    media.addEventListener("change", onSystemChange);
    window.addEventListener("storage", onStorage);
    return () => {
      media.removeEventListener("change", onSystemChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const setTheme = useCallback((nextTheme: Theme) => {
    apply(nextTheme);
    setThemeState(nextTheme);
    try {
      localStorage.setItem(KEY, nextTheme);
    } catch {
      // The current page still changes theme when browser storage is unavailable.
    }
  }, []);

  const toggle = useCallback(
    () => setTheme(document.documentElement.classList.contains("dark") ? "light" : "dark"),
    [setTheme],
  );

  return { theme, setTheme, toggle };
}
