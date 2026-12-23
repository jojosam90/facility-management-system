"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Building2, Loader2, LogOut, Menu, Moon, Sun, X, Zap } from "lucide-react";
import { signOut, useUser } from "@/lib/auth";
import { NAV } from "@/lib/nav";
import { HOTEL } from "@/lib/data";
import { useSgClock } from "@/lib/clock";
import { useApp } from "./providers";

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2">
      <span className="grid size-8 place-items-center rounded-lg bg-brand text-white">
        <Zap className="size-4" strokeWidth={2.5} />
      </span>
      <span className="text-base font-semibold tracking-tight">
        Energy<span className="text-brand">Lens</span>
      </span>
    </Link>
  );
}

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const groups = [...new Set(NAV.map((n) => n.group))];
  return (
    <nav className="flex flex-col gap-5">
      {groups.map((g) => (
        <div key={g}>
          <div className="px-3 pb-1.5 text-xs font-medium uppercase tracking-wider text-ink-3">{g}</div>
          <ul className="flex flex-col gap-0.5">
            {NAV.filter((n) => n.group === g).map((n) => {
              const active = isActive(pathname, n.href);
              const Icon = n.icon;
              return (
                <li key={n.href}>
                  <Link
                    href={n.href}
                    onClick={onNavigate}
                    className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                      active ? "bg-brand-soft font-medium text-brand" : "text-ink-2 hover:bg-surface-2 hover:text-ink"
                    }`}
                  >
                    <Icon className="size-4" />
                    <span className="flex-1">{n.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { theme, toggleTheme } = useApp();
  const clock = useSgClock();
  const [moreOpen, setMoreOpen] = useState(false);
  const mobileItems = NAV.filter((n) => n.mobile);
  const moreActive = !mobileItems.some((n) => isActive(pathname, n.href));
  const user = useUser();
  const router = useRouter();
  const onLogin = pathname === "/login";

  // Not signed in → send to the login page.
  useEffect(() => {
    if (!onLogin && user === "") router.replace("/login");
  }, [onLogin, user, router]);

  if (onLogin) return <>{children}</>;
  if (!user) {
    return (
      <div className="grid min-h-dvh place-items-center text-ink-2" role="status">
        <span className="flex items-center gap-2 text-sm">
          <Loader2 className="size-4 animate-spin" /> Loading EnergyLens…
        </span>
      </div>
    );
  }

  const logout = () => {
    signOut();
    router.replace("/login");
  };

  return (
    <div className="flex min-h-dvh">
      {/* Desktop sidebar */}
      <aside className="print:hidden sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-6 border-r border-line bg-surface px-3 py-5 lg:flex">
        <div className="px-2">
          <Logo />
        </div>
        <div className="flex-1 overflow-y-auto scrollbar-none">
          <NavList />
        </div>
        <div className="rounded-xl bg-surface-2 p-3 text-xs text-ink-2">
          <div className="flex items-center gap-2 font-medium text-ink">
            <Building2 className="size-3.5" /> {HOTEL.name}
          </div>
          <div className="mt-1">
            {HOTEL.rooms} rooms · {HOTEL.floors} floors · {HOTEL.location}
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="print:hidden sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-surface/90 px-4 backdrop-blur md:px-6">
          <div className="lg:hidden">
            <Logo />
          </div>
          <div className="hidden min-w-0 items-center gap-2 text-sm lg:flex">
            <span className="font-medium">{HOTEL.name}</span>
            <span className="text-ink-3">·</span>
            <span className="text-ink-2 tabular" suppressHydrationWarning>{clock}</span>
          </div>
          <div className="ml-auto flex items-center gap-1.5">
            <span className="mr-1 hidden items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-xs text-ink-2 sm:inline-flex">
              <span className="live-dot size-1.5 rounded-full bg-good" /> Live
            </span>
            <button
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              className="grid size-9 place-items-center rounded-lg text-ink-2 hover:bg-surface-2"
            >
              {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </button>
            <div className="ml-1 grid size-8 place-items-center rounded-full bg-brand-soft text-xs font-semibold text-brand" title={`Signed in as ${user}`}>
              GM
            </div>
            <button
              onClick={logout}
              className="ml-1 inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm text-ink-2 hover:bg-surface-2 hover:text-ink"
            >
              <LogOut className="size-4" />
              <span className="hidden sm:inline">Log out</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1920px] flex-1 px-4 pb-28 pt-5 md:px-6 lg:px-8 lg:pb-6">{children}</main>
      </div>

      {/* Mobile bottom tab bar */}
      <nav className="print:hidden fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        <ul className="grid grid-cols-5">
          {mobileItems.map((n) => {
            const active = isActive(pathname, n.href);
            const Icon = n.icon;
            return (
              <li key={n.href}>
                <Link
                  href={n.href}
                  className={`relative flex flex-col items-center gap-1 py-2.5 text-xs ${active ? "text-brand" : "text-ink-3"}`}
                >
                  <Icon className="size-5" strokeWidth={active ? 2.25 : 1.75} />
                  {n.label.split(" ")[0]}
                </Link>
              </li>
            );
          })}
          <li>
            <button
              onClick={() => setMoreOpen(true)}
              className={`flex w-full flex-col items-center gap-1 py-2.5 text-xs ${moreActive ? "text-brand" : "text-ink-3"}`}
            >
              <Menu className="size-5" />
              More
            </button>
          </li>
        </ul>
      </nav>

      {/* Mobile "More" sheet */}
      {moreOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
          <button aria-label="Close menu" className="absolute inset-0 bg-black/40" onClick={() => setMoreOpen(false)} />
          <div className="absolute inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-2xl bg-surface p-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
            <div className="mb-3 flex items-center justify-between">
              <span className="font-semibold">Menu</span>
              <button onClick={() => setMoreOpen(false)} aria-label="Close" className="grid size-9 place-items-center rounded-lg hover:bg-surface-2">
                <X className="size-4" />
              </button>
            </div>
            <NavList onNavigate={() => setMoreOpen(false)} />
          </div>
        </div>
      )}
    </div>
  );
}
