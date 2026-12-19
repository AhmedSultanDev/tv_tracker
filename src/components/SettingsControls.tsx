"use client";

import { useSyncExternalStore } from "react";
import { setRegion } from "@/app/actions";
import { useAction } from "@/components/useAction";

type Theme = "system" | "light" | "dark";
const THEME_EVENT = "cue-theme";

function readTheme(): Theme {
  try {
    const stored = localStorage.getItem("theme");
    return stored === "light" || stored === "dark" ? stored : "system";
  } catch {
    return "system";
  }
}

function subscribe(callback: () => void) {
  window.addEventListener(THEME_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(THEME_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function applyTheme(theme: Theme) {
  try {
    if (theme === "system") localStorage.removeItem("theme");
    else localStorage.setItem("theme", theme);
  } catch {
    // Storage blocked: the choice still applies until the page is reloaded.
  }
  if (theme === "system") document.documentElement.removeAttribute("data-theme");
  else document.documentElement.setAttribute("data-theme", theme);
  window.dispatchEvent(new Event(THEME_EVENT));
}

export function ThemeSelect() {
  // The server cannot know the stored choice, so it renders "system" and
  // the browser corrects it on hydration without a mismatch error.
  const theme = useSyncExternalStore<Theme>(subscribe, readTheme, () => "system");
  const options: { id: Theme; label: string }[] = [
    { id: "system", label: "Match system" },
    { id: "light", label: "Light" },
    { id: "dark", label: "Dark" },
  ];
  return (
    <div
      role="group"
      aria-label="Theme"
      className="inline-flex rounded-full border border-line bg-bg p-0.5"
    >
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          aria-pressed={theme === option.id}
          onClick={() => applyTheme(option.id)}
          className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
            theme === option.id ? "bg-ink text-bg" : "text-muted hover:text-ink"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function RegionSelect({
  region,
  options,
}: {
  region: string;
  options: { code: string; name: string }[];
}) {
  const { pending, error, run } = useAction();
  return (
    <div className="flex flex-wrap items-center gap-3">
      <select
        value={region}
        disabled={pending}
        onChange={(event) => run(() => setRegion(event.target.value))}
        aria-label="Country"
        className="rounded-md border border-line bg-bg px-3 py-1.5 text-sm"
      >
        {options.map((option) => (
          <option key={option.code} value={option.code}>
            {option.name}
          </option>
        ))}
      </select>
      {error && (
        <span role="alert" className="text-sm text-accent">
          {error}
        </span>
      )}
    </div>
  );
}
