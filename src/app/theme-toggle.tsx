"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useServerInsertedHTML } from "next/navigation";
import { useRef, useState } from "react";

const restoreTheme = `
  try {
    const theme = localStorage.getItem("theme");
    if (theme === "dark" || theme === "light") {
      document.documentElement.dataset.theme = theme;
    }
  } catch {}
`;

// Apply the saved override before first paint, never during a client refresh.
export function ThemeScript() {
  const inserted = useRef(false);
  useServerInsertedHTML(() => {
    if (inserted.current) return null;
    inserted.current = true;
    return <script dangerouslySetInnerHTML={{ __html: restoreTheme }} />;
  });
  return null;
}

const modes = [
  { value: "system", label: "Use device theme", Icon: Monitor },
  { value: "light", label: "Light mode", Icon: Sun },
  { value: "dark", label: "Dark mode", Icon: Moon },
] as const;

type Mode = (typeof modes)[number]["value"];

export default function ThemeToggle() {
  const [mode, setMode] = useState<Mode>(() => {
    const saved =
      typeof document !== "undefined" && document.documentElement.dataset.theme;
    return saved === "dark" || saved === "light" ? saved : "system";
  });

  function choose(next: Mode) {
    setMode(next);
    const root = document.documentElement;
    if (next === "system") root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", next);

    try {
      if (next === "system") localStorage.removeItem("theme");
      else localStorage.setItem("theme", next);
    } catch {
      // The selected mode still works for this page if storage is blocked.
    }
  }

  return (
    <div className="theme-toggle" role="group" aria-label="Theme">
      {modes.map(({ value, label, Icon }) => (
        <button
          key={value}
          type="button"
          title={label}
          aria-label={label}
          aria-pressed={mode === value}
          onClick={() => choose(value)}
        >
          <Icon size={17} aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}
