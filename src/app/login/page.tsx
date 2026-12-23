"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Eye, EyeOff, Loader2, Zap } from "lucide-react";
import { DEFAULT_LOGIN, signIn, useUser } from "@/lib/auth";
import { HOTEL } from "@/lib/data";

const FEATURES = [
  { title: "See energy and water live", text: "Every meter in the hotel, refreshed every 3 seconds, on any device." },
  { title: "Find waste room by room", text: "Spot empty rooms with the A/C on, leaks at night and inefficient chillers." },
  { title: "Let AI workflows act for you", text: "Build IF / ELSE rules in plain English to alert staff and adjust devices." },
];

export default function LoginPage() {
  const router = useRouter();
  const user = useUser();
  const [username, setUsername] = useState(DEFAULT_LOGIN.username);
  const [password, setPassword] = useState(DEFAULT_LOGIN.password);
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Already signed in → go straight to the dashboard.
  useEffect(() => {
    if (user) router.replace("/");
  }, [user, router]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    setTimeout(() => {
      const err = signIn(username, password);
      if (err) {
        setError(err);
        setBusy(false);
      } else {
        router.replace("/");
      }
    }, 500);
  };

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      {/* Brand panel */}
      <section className="relative overflow-hidden bg-[linear-gradient(135deg,#1b64be_0%,#1f7fd8_45%,#00a58e_100%)] px-6 py-8 text-white sm:px-10 lg:px-14 lg:py-12">
        <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 size-96 rounded-full bg-white/10 blur-2xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-32 left-1/3 size-[28rem] rounded-full bg-[#00d1b2]/20 blur-3xl" />

        <div className="relative flex h-full flex-col">
          <div className="flex items-center gap-3">
            <span className="grid size-12 place-items-center rounded-2xl bg-white/15 ring-1 ring-white/25">
              <Zap className="size-6" strokeWidth={2.5} />
            </span>
            <div>
              <div className="text-2xl font-semibold tracking-tight">EnergyLens</div>
              <div className="text-xs font-medium uppercase tracking-[0.14em] text-white/80">Hotel energy &amp; facilities</div>
            </div>
          </div>

          <div className="my-10 lg:my-auto">
            <h1 className="max-w-xl text-4xl font-semibold leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl">
              Cut hotel energy waste, room by room.
            </h1>
            <p className="mt-5 max-w-lg text-base text-white/85 sm:text-lg">
              Live electricity and water use, waste alerts and automated workflows for {HOTEL.name}.
            </p>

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
            {busy && <Loader2 className="size-5 animate-spin" />}
            {busy ? "Logging in…" : "Log in"}
          </button>

          <p className="mt-6 text-center text-sm text-ink-3">Your account details are already filled in. Just press Log in.</p>
        </form>
      </section>
    </div>
  );
}
