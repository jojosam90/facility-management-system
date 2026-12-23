"use client";

import { useSyncExternalStore } from "react";
import { NOW_LABEL } from "@/lib/data";

/** Live wall clock in Singapore time (Asia/Singapore, UTC+8). */
const fmt = new Intl.DateTimeFormat("en-SG", {
  timeZone: "Asia/Singapore",
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
});

function label() {
  const p = Object.fromEntries(fmt.formatToParts(new Date()).map((x) => [x.type, x.value]));
  return `${p.weekday}, ${p.day} ${p.month} ${p.year} · ${p.hour}:${p.minute}:${p.second} SGT`;
}

let snapshot = "";
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;

function subscribe(cb: () => void) {
  listeners.add(cb);
  if (!timer) {
    snapshot = label();
    timer = setInterval(() => {
      snapshot = label();
      listeners.forEach((l) => l());
    }, 1000);
  }
  return () => {
    listeners.delete(cb);
    if (listeners.size === 0 && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}

export function useSgClock() {
  return useSyncExternalStore(
    subscribe,
    () => snapshot || (snapshot = label()),
    () => `${NOW_LABEL} SGT`,
  );
}
