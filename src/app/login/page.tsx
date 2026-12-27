"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Eye, EyeOff, GitCompareArrows, Leaf, Loader2 } from "lucide-react";
import { DEFAULT_LOGIN, signIn, useUser } from "@/lib/auth";
import { HOTEL } from "@/lib/data";
import { APP_NAME, APP_SHORT, SHOW_OLD_VERSIONS, VERSION, VERSIONS } from "@/lib/v2";

const FEATURES = [
  {
    title: "Energy, water and waste in one place",
    text: "Simple pie charts for cost, carbon, water and waste, with an eco score out of 10.",
  },
  {
    title: "Know the cost per guest",
    text: "Utility cost per guest night, with guests, door counts and visitors in one view.",
  },
  {
    title: "Aligned to Green Plan 2030",
    text: "Carbon, solar credits, water saved and waste recycled, in a one-page report.",
  },
];

export default function LoginPage() {
  const router = useRouter();
  const user = useUser();
  const [username, setUsername] = useState(DEFAULT_LOGIN.username);
  const [password, setPassword] = useState(DEFAULT_LOGIN.password);
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Already signed in → go straight to the dashboard (unless a log-in is in progress).
  useEffect(() => {
    if (user && !busy) router.replace("/");
  }, [user, busy, router]);

  const [target, setTarget] = useState<string>("/");

  const logIn = (to: string) => {
    setError(null);
    setTarget(to);
    setBusy(true);
    setTimeout(() => {
      const err = signIn(username, password);
      if (err) {
        setError(err);
        setBusy(false);
      } else {
        router.replace(to);
      }
    }, 500);
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    logIn("/");
  };

  return (
    <div className="grid min-h-dvh overflow-x-clip lg:grid-cols-[1.1fr_1fr]">
      {/* Brand panel */}
      <section className="relative overflow-hidden bg-[linear-gradient(135deg,#1b64be_0%,#1f7fd8_45%,#00a58e_100%)] px-6 py-8 text-white sm:px-10 lg:px-14 lg:py-12">
        <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 size-96 rounded-full bg-white/10 blur-2xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-32 left-1/3 size-[28rem] rounded-full bg-[#00d1b2]/20 blur-3xl" />

        <div className="relative flex h-full flex-col">
          <div className="flex items-center gap-3">
            <span className="grid size-12 place-items-center rounded-2xl bg-white/15 ring-1 ring-white/25">
              <Leaf className="size-6" strokeWidth={2.5} />
            </span>
            <div>
              <div className="text-xl font-semibold leading-tight tracking-tight sm:text-2xl">{APP_NAME}</div>
              <div className="text-xs font-medium uppercase tracking-[0.14em] text-white/80">{APP_SHORT} · for hotels</div>
            </div>
          </div>

          <div className="my-10 lg:my-auto">
            <h1 className="max-w-xl text-4xl font-semibold leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl">Cut hotel energy waste, room by room.</h1>
            <p className="mt-5 max-w-lg text-base text-white/85 sm:text-lg">Energy, water, waste and carbon for {HOTEL.name}, made simple for management.</p>

            <ul className="mt-10 hidden space-y-6 sm:block">
              {FEATURES.map((f) => (
                <li key={f.title} className="flex gap-4">
                  <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-full bg-white/15 ring-1 ring-white/25">
                    <Check className="size-4" />
                  </span>
                  <div>
                    <div className="text-lg font-semibold">{f.title}</div>
                    <div className="text-white/80">{f.text}</div>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <p className="hidden text-xs text-white/70 lg:block">
            {HOTEL.name} · {HOTEL.rooms} rooms · {HOTEL.location}
          </p>
        </div>
      </section>

      {/* Form */}
      <section className="flex items-center justify-center bg-surface px-6 py-12 sm:px-10">
        <form onSubmit={submit} className="w-full max-w-md" noValidate>
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">Welcome back</h2>
          <p className="mt-3 text-ink-2">Log in to monitor the hotel&apos;s energy and water.</p>

          <label htmlFor="username" className="mt-10 block text-sm font-medium">
            Username
          </label>
          <input
            id="username"
            name="username"
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="mt-2 w-full rounded-xl border border-line bg-surface px-4 py-3.5 text-base outline-none transition focus:border-brand focus:ring-4 focus:ring-[color-mix(in_srgb,var(--brand)_18%,transparent)]"
          />

          <label htmlFor="password" className="mt-6 block text-sm font-medium">
            Password
          </label>
          <div className="relative mt-2">
            <input
              id="password"
              name="password"
              type={show ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-line bg-surface-2 px-4 py-3.5 pr-12 text-base outline-none transition focus:border-brand focus:bg-surface focus:ring-4 focus:ring-[color-mix(in_srgb,var(--brand)_18%,transparent)]"
            />
            <button
              type="button"
              onClick={() => setShow((s) => !s)}
              aria-label={show ? "Hide password" : "Show password"}
              className="absolute right-2 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-ink-3 hover:text-ink"
            >
              {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
            </button>
          </div>

          {error && (
            <p role="alert" className="mt-4 rounded-lg border border-critical/40 bg-[color-mix(in_srgb,var(--critical)_8%,transparent)] px-3 py-2 text-sm text-critical">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="mt-8 flex w-full items-center justify-center gap-2 rounded-xl bg-brand py-4 text-lg font-medium text-white shadow-sm transition hover:opacity-90 disabled:opacity-70"
          >
            {busy && target === "/" && <Loader2 className="size-5 animate-spin" />}
            {busy && target === "/" ? "Logging in…" : "Log in"}
          </button>

          <p className="mt-6 text-center text-sm text-ink-3">Your account details are already filled in. Just press Log in.</p>

          {SHOW_OLD_VERSIONS && (
            <>
              <Link href="/versions" className="group mt-8 flex items-center gap-3 rounded-xl border border-line px-4 py-3 transition hover:border-brand hover:bg-brand-soft">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand">
                  <GitCompareArrows className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">Version {VERSION.current}</span>
                  <span className="block text-xs text-ink-2">Released {VERSION.released} · compare versions 1.0, 2.0 and 3.0</span>
                </span>
                <ArrowRight className="size-4 text-ink-3 transition group-hover:translate-x-0.5 group-hover:text-brand" />
              </Link>

              <div className="mt-3 grid grid-cols-3 gap-2">
                {VERSIONS.map((b) => {
                  const latest = b.id === VERSION.current;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      disabled={busy}
                      onClick={() => logIn(b.home)}
                      className={`flex flex-col items-center justify-center rounded-xl border px-2 py-3 text-center transition disabled:opacity-60 ${
                        latest ? "border-brand bg-brand-soft text-brand hover:opacity-90" : "border-line hover:border-brand hover:bg-surface-2"
                      }`}
                    >
                      <span className="flex items-center gap-1.5 text-sm font-semibold">
                        {busy && target === b.home && <Loader2 className="size-4 animate-spin" />}
                        Version {b.id}
                      </span>
                      <span className="text-xs leading-snug text-ink-2">{b.sub}</span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </form>
      </section>
    </div>
  );
}
