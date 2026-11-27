"use client";

import React, { useState, useEffect } from "react";

export const ThemeToggle: React.FC = () => {
  const [isDark, setIsDark] = useState<boolean>(false);

  useEffect(() => {
    const isDarkStored = localStorage.getItem("ck-theme") === "dark" ||
      (!("ck-theme" in localStorage) && window.matchMedia("(prefers-color-scheme: dark)").matches);
    setIsDark(isDarkStored);
    if (isDarkStored) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, []);

  const toggleTheme = () => {
    const nextDark = !isDark;
    setIsDark(nextDark);
    if (nextDark) {
      document.documentElement.classList.add("dark");
      localStorage.setItem("ck-theme", "dark");
    } else {
      document.documentElement.classList.remove("dark");
      localStorage.setItem("ck-theme", "light");
    }
  };

  return (
    <button
      onClick={toggleTheme}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors dark:border-[#1E202E] dark:bg-[#12131A] dark:text-slate-300 dark:hover:bg-[#181A24]"
      title="Toggle Light / Dark mode"
      aria-label="Toggle theme"
    >
      <span>{isDark ? "🌙 Dark" : "☀️ Light"}</span>
    </button>
  );
};

