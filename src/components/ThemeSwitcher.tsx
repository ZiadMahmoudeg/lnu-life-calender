"use client";

import { useEffect, useState } from "react";

type Theme = "light" | "dark" | "system";

export default function ThemeSwitcher() {
  const [theme, setThemeState] = useState<Theme>("system");

  const applyTheme = (t: Theme) => {
    const root = document.documentElement;
    let isDark = false;
    if (t === "dark") {
      isDark = true;
    } else if (t === "light") {
      isDark = false;
    } else {
      isDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    }

    if (isDark) {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  };

  const setTheme = (t: Theme) => {
    setThemeState(t);
    try {
      localStorage.setItem("cu_portal_theme", t);
    } catch {}
    applyTheme(t);
  };

  useEffect(() => {
    let saved: Theme = "system";
    try {
      saved = (localStorage.getItem("cu_portal_theme") as Theme) || "system";
    } catch {}
    setThemeState(saved);
    applyTheme(saved);

    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = () => {
      try {
        if (localStorage.getItem("cu_portal_theme") === "system") {
          applyTheme("system");
        }
      } catch {}
    };
    mediaQuery.addEventListener("change", handler);
    return () => mediaQuery.removeEventListener("change", handler);
  }, []);

  return (
    <div className="flex items-center gap-3">
      <div
        id="theme-switcher"
        className="flex items-center bg-surface-container-low dark:bg-dark-surface p-1 rounded-full border border-light-border dark:border-dark-border text-light-text-secondary dark:text-dark-text-secondary"
      >
        <button
          id="theme-light-btn"
          type="button"
          onClick={() => setTheme("light")}
          title="وضع فاتح"
          className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${
            theme === "light"
              ? "bg-light-surface text-primary shadow-xs"
              : "hover:text-primary dark:hover:text-white"
          }`}
        >
          <span className="material-symbols-outlined text-sm">light_mode</span>
        </button>
        <button
          id="theme-dark-btn"
          type="button"
          onClick={() => setTheme("dark")}
          title="وضع داكن"
          className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${
            theme === "dark"
              ? "dark:bg-dark-surface dark:text-white shadow-xs"
              : "hover:text-primary dark:hover:text-white"
          }`}
        >
          <span className="material-symbols-outlined text-sm">dark_mode</span>
        </button>
        <button
          id="theme-auto-btn"
          type="button"
          onClick={() => setTheme("system")}
          title="تلقائي (حسب النظام)"
          className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${
            theme === "system"
              ? "bg-light-surface dark:bg-dark-surface text-primary dark:text-white shadow-xs"
              : "hover:text-primary dark:hover:text-white"
          }`}
        >
          <span className="material-symbols-outlined text-sm">brightness_auto</span>
        </button>
      </div>
    </div>
  );
}
