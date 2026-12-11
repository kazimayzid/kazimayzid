"use client";

import { useTheme } from "@/hooks/use-theme";

interface ThemeToggleProps {
  className?: string;
  label?: string;
}

export default function ThemeToggle({ className = "", label = "Toggle dark mode" }: ThemeToggleProps) {
  const { theme, toggle } = useTheme();

  return (
    <button
      type="button"
      role="switch"
      aria-checked={theme === undefined ? undefined : theme === "dark"}
      aria-label={label}
      title={label}
      onClick={toggle}
      className={`group relative h-9 w-[4.5rem] shrink-0 cursor-pointer overflow-hidden rounded-full border border-white/50 shadow-[inset_0_2px_6px_rgba(0,0,0,.28),0_2px_10px_rgba(14,165,233,.25)] outline-none transition-[box-shadow,border-color] duration-500 focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-white active:scale-95 dark:border-white/10 dark:shadow-[inset_0_2px_6px_rgba(0,0,0,.6),0_2px_14px_rgba(99,102,241,.3)] dark:focus-visible:ring-indigo-400 dark:focus-visible:ring-offset-slate-950 ${className}`}
    >
      <span aria-hidden className="absolute inset-0 bg-gradient-to-b from-sky-300 to-sky-500 transition-opacity duration-500 dark:opacity-0" />
      <span aria-hidden className="absolute inset-0 bg-gradient-to-b from-indigo-950 to-slate-900 opacity-0 transition-opacity duration-500 dark:opacity-100" />
      <span aria-hidden className="absolute inset-0 transition-all duration-500 dark:translate-y-6 dark:opacity-0">
        <span className="absolute bottom-1 right-2 h-3 w-7 rounded-full bg-white/90" />
        <span className="absolute bottom-2.5 right-5 h-3 w-4 rounded-full bg-white/80" />
        <span className="absolute bottom-0.5 right-8 h-2.5 w-5 rounded-full bg-white/70" />
      </span>
      <span aria-hidden className="absolute inset-0 -translate-y-6 opacity-0 transition-all duration-500 dark:translate-y-0 dark:opacity-100">
        <span className="absolute left-3 top-2 h-[3px] w-[3px] animate-pulse rounded-full bg-white motion-reduce:animate-none" />
        <span className="absolute left-6 top-5 h-0.5 w-0.5 animate-pulse rounded-full bg-indigo-100 [animation-delay:.6s] motion-reduce:animate-none" />
        <span className="absolute left-9 top-2.5 h-0.5 w-0.5 animate-pulse rounded-full bg-white [animation-delay:1.1s] motion-reduce:animate-none" />
        <span className="absolute left-4 top-6 h-[3px] w-[3px] animate-pulse rounded-full bg-sky-100 [animation-delay:1.6s] motion-reduce:animate-none" />
      </span>
      <span aria-hidden className="absolute left-1 top-1 h-7 w-7 translate-x-0 transition-transform duration-500 ease-[cubic-bezier(.68,-0.3,.27,1.3)] group-hover:scale-105 dark:translate-x-9 motion-reduce:transition-none">
        <span className="absolute inset-0 rounded-full bg-gradient-to-br from-yellow-200 to-amber-400 shadow-[0_0_0_4px_rgba(253,224,71,.28),0_0_16px_4px_rgba(251,191,36,.6)] transition-all duration-500 dark:rotate-90 dark:scale-50 dark:opacity-0" />
        <span className="absolute inset-0 -rotate-90 scale-50 rounded-full bg-gradient-to-br from-slate-100 to-slate-300 opacity-0 shadow-[0_0_14px_2px_rgba(199,210,254,.4)] transition-all duration-500 dark:rotate-0 dark:scale-100 dark:opacity-100">
          <span className="absolute left-1 top-1.5 h-2 w-2 rounded-full bg-slate-400/50" />
          <span className="absolute bottom-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-slate-400/50" />
          <span className="absolute bottom-2.5 left-3 h-1 w-1 rounded-full bg-slate-400/40" />
        </span>
      </span>
    </button>
  );
}
