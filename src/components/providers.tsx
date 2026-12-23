"use client";

import { createContext, useCallback, useContext, useEffect, useSyncExternalStore } from "react";
import { DEFAULT_SETTINGS, type Settings } from "@/lib/data";
import { THEME_KEY } from "@/lib/theme";

type Theme = "light" | "dark";

type Ctx = {
  settings: Settings;
  updateSettings: (patch: Partial<Settings>) => void;
  resetSettings: () => void;
  theme: Theme;
  toggleTheme: () => void;
};

const AppContext = createContext<Ctx | null>(null);

const SETTINGS_KEY = "energylens.settings";

/* Tiny localStorage-backed store with cached snapshots (stable references). */
const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  const onStorage = () => cb();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
};
const emit = () => listeners.forEach((l) => l());

let cachedRaw: string | null | undefined;
let cachedSettings: Settings = DEFAULT_SETTINGS;
function readSettings(): Settings {
  const raw = localStorage.getItem(SETTINGS_KEY);
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    try {
      cachedSettings = raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : DEFAULT_SETTINGS;
    } catch {
      cachedSettings = DEFAULT_SETTINGS;
    }
  }
  return cachedSettings;
}

function readTheme(): Theme {
  const stored = localStorage.getItem(THEME_KEY);
  if (stored === "light" || stored === "dark") return stored;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}


export function Providers({ children }: { children: React.ReactNode }) {
  const settings = useSyncExternalStore(subscribe, readSettings, () => DEFAULT_SETTINGS);
  const theme = useSyncExternalStore(subscribe, readTheme, () => "light" as Theme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...readSettings(), ...patch }));
    emit();
  }, []);

  const resetSettings = useCallback(() => {
    localStorage.removeItem(SETTINGS_KEY);
    emit();
  }, []);

  const toggleTheme = useCallback(() => {
    localStorage.setItem(THEME_KEY, readTheme() === "dark" ? "light" : "dark");
    emit();
  }, []);

  return (
    <AppContext.Provider value={{ settings, updateSettings, resetSettings, theme, toggleTheme }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside <Providers>");
  return ctx;
}
