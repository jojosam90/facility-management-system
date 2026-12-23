"use client";

import { useSyncExternalStore } from "react";

/**
 * Simple client-side sign-in for the prototype. Replace with real auth
 * (e.g. an identity provider + server session) before going to production.
 */
const KEY = "energylens-user";

/** Pre-filled account so the login page only needs one click. */
export const DEFAULT_LOGIN = { username: "facility.manager", password: "EnergyLens2026" };

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => e.key === KEY && cb();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

/** null = still checking (server render / hydration), "" = signed out, otherwise the username. */
export function useUser(): string | null {
  return useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(KEY) ?? "",
    () => null,
  );
}

export function signIn(username: string, password: string): string | null {
  if (!username.trim() || !password) return "Enter your username and password.";
  if (username.trim() !== DEFAULT_LOGIN.username || password !== DEFAULT_LOGIN.password) return "Username or password is incorrect.";
  localStorage.setItem(KEY, username.trim());
  emit();
  return null;
}

export function signOut() {
  localStorage.removeItem(KEY);
  emit();
}
