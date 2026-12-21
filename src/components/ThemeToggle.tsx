"use client";

import { useState } from "react";

export function ThemeToggle() {
  const [light, setLight] = useState(() => typeof document !== "undefined" && document.documentElement.classList.contains("light"));
  return (
    <button
      aria-label={light ? "Switch to dark mode" : "Switch to light mode"}
      onClick={() => {
        const next = !light;
        document.documentElement.classList.toggle("light", next);
        try {
          localStorage.setItem("theme", next ? "light" : "dark");
        } catch {}
        setLight(next);
      }}
      className="flex h-8 w-8 items-center justify-center rounded-full border border-line text-sm text-ink-soft"
    >
      {light ? "☾" : "☀"}
    </button>
  );
}
