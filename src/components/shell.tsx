"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useTown } from "@/lib/client/data-context";
import { userStore } from "@/lib/client/user-store";
import { formatMinutes, DAY_NAMES } from "@/lib/engine/time";
import { Wordmark } from "./brand";
import { Button, cx } from "./ui";

const NAV = [
  { href: "/", label: "Home", icon: "M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" },
  { href: "/specials", label: "Specials", icon: "M4 7h16M4 12h16M4 17h10" },
  { href: "/explore", label: "Explore", icon: "M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z" },
  { href: "/events", label: "Events", icon: "M9 18V6l11-2v12M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zm11-2a3 3 0 1 1-6 0 3 3 0 0 1 6 0z" },
  { href: "/profile", label: "Profile", icon: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-8 9a8 8 0 0 1 16 0" },
];

export function BottomNav() {
  const path = usePathname();
  return (
    <nav aria-label="Primary" className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 backdrop-blur md:hidden">
      <ul className="mx-auto grid max-w-lg grid-cols-5">
        {NAV.map((n) => {
          const active = n.href === "/" ? path === "/" : path.startsWith(n.href) || (n.href === "/explore" && path.startsWith("/bars"));
          return (
            <li key={n.href}>
              <Link href={n.href} aria-current={active ? "page" : undefined} className={cx("flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold", active ? "text-ink" : "text-muted")}>
                <svg viewBox="0 0 24 24" className={cx("h-6 w-6", active && "text-accent")} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d={n.icon} />
                </svg>
                {n.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function TopBar() {
  const { data, towns, now, timeTravel } = useTown();
  const path = usePathname();
  const router = useRouter();
  const [picker, setPicker] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!picker) return;
    const onDoc = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setPicker(false);
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [picker]);

  function chooseTown(slug: string) {
    document.cookie = `stool_town=${slug}; path=/; max-age=31536000; samesite=lax`;
    userStore.set((u) => ({ ...u, preferredTown: slug }));
    setPicker(false);
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/90 backdrop-blur">
      {timeTravel && (
        <div className="bg-gold px-4 py-1 text-center text-xs font-semibold text-charcoal">
          Preview clock: {DAY_NAMES[now.weekday]} {formatMinutes(now.minutes)}. Remove <code>?at=</code> from the URL for live time.
        </div>
      )}
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4">
        <Link href="/" aria-label="The Stool home">
          <Wordmark size="sm" />
        </Link>
        <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
          {NAV.map((n) => {
            const active = n.href === "/" ? path === "/" : path.startsWith(n.href);
            return (
              <Link key={n.href} href={n.href} className={cx("rounded-full px-3 py-1.5 text-sm font-semibold", active ? "bg-surface-2 text-ink" : "text-muted hover:text-ink")}>
                {n.label}
              </Link>
            );
          })}
          <Link href="/business" className="ml-2 rounded-full border border-line px-3 py-1.5 text-sm font-semibold text-muted hover:text-ink">
            For Business
          </Link>
        </nav>
        <div ref={ref} className="relative">
          <button type="button" onClick={() => setPicker((p) => !p)} aria-expanded={picker} aria-haspopup="listbox" className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-sm font-semibold">
            <svg viewBox="0 0 24 24" className="h-4 w-4 text-accent" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" />
            </svg>
            {data.town.name}, {data.town.state}
            <span aria-hidden className="text-muted">▾</span>
          </button>
          {picker && (
            <div role="listbox" aria-label="Choose a college town" className="absolute right-0 mt-2 w-64 rounded-2xl border border-line bg-surface p-2 shadow-xl">
              {towns.map((t) => (
                <button
                  key={t.slug}
                  role="option"
                  aria-selected={t.slug === data.town.slug}
                  disabled={t.status !== "live"}
                  onClick={() => chooseTown(t.slug)}
                  className={cx("flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm", t.slug === data.town.slug ? "bg-surface-2 font-semibold" : "hover:bg-surface-2", t.status !== "live" && "opacity-60")}
                >
                  <span>
                    {t.name}, {t.state}
                  </span>
                  <span className="text-xs text-muted">{t.status === "live" ? (t.slug === data.town.slug ? "Current" : "") : "Coming soon"}</span>
                </button>
              ))}
              <Link href="/towns" onClick={() => setPicker(false)} className="mt-1 block rounded-xl px-3 py-2 text-sm font-semibold text-accent hover:bg-surface-2">
                All college towns →
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="mx-auto mt-16 max-w-6xl border-t border-line px-4 pt-6 pb-28 text-sm text-muted md:pb-10">
      <p className="font-semibold text-ink">Know before you go. Drink responsibly.</p>
      <p className="mt-1 max-w-2xl">
        The Stool is a discovery guide, not an alcohol seller. Alcohol content is for adults 21+. Specials change; every listing shows its source and the date
        it was last verified. Never drink and drive: plan your ride home before you go out.
      </p>
      <nav className="mt-4 flex flex-wrap gap-x-4 gap-y-2" aria-label="Legal">
        <Link href="/about" className="hover:text-ink">How we verify data</Link>
        <Link href="/legal/terms" className="hover:text-ink">Terms</Link>
        <Link href="/legal/privacy" className="hover:text-ink">Privacy</Link>
        <Link href="/legal/responsible" className="hover:text-ink">Responsible drinking</Link>
        <Link href="/business" className="hover:text-ink">The Stool for Business</Link>
        <Link href="/admin" className="hover:text-ink">Admin</Link>
      </nav>
      <p className="mt-4 text-xs">© {new Date().getFullYear()} The Stool. Good times. Better deals.</p>
    </footer>
  );
}

/** One-time 21+ notice. Content stays browsable; we just ask once and remember it. */
export function AgeGate() {
  const confirmed = userStore.useStore((u) => u.ageConfirmedAt);
  const [mounted, setMounted] = useState(false);
  const [under, setUnder] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted || confirmed) return null;
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="age-title" className="fixed inset-0 z-50 grid place-items-end bg-black/60 p-3 sm:place-items-center">
      <div className="w-full max-w-md rounded-3xl bg-surface p-6 text-ink shadow-2xl">
        <Wordmark />
        {under ? (
          <>
            <h2 id="age-title" className="font-display mt-5 text-2xl font-semibold">Come back when you&apos;re 21</h2>
            <p className="mt-2 text-sm text-muted">The Stool lists bar specials and alcohol promotions, so it&apos;s for adults 21 and over.</p>
          </>
        ) : (
          <>
            <h2 id="age-title" className="font-display mt-5 text-2xl font-semibold">Are you 21 or older?</h2>
            <p className="mt-2 text-sm text-muted">
              The Stool shows alcohol specials at local bars. By continuing you confirm you are of legal drinking age and agree to our{" "}
              <Link href="/legal/terms" className="underline">Terms</Link>. Please drink responsibly.
            </p>
            <div className="mt-5 flex gap-2">
              <Button variant="secondary" className="flex-1" onClick={() => setUnder(true)}>No</Button>
              <Button className="flex-1" onClick={() => userStore.set((u) => ({ ...u, ageConfirmedAt: new Date().toISOString() }))}>Yes, I&apos;m 21+</Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export function DataBanner() {
  const { isDemo, origin, fallbackReason } = useTown();
  if (fallbackReason)
    return <div className="bg-danger/10 px-4 py-1.5 text-center text-xs text-danger">Live database unavailable, showing the bundled verified dataset.</div>;
  if (!isDemo || origin !== "seed") return null;
  return null;
}

/** Applies the theme preference to <html> and keeps it in sync. */
export function ThemeSync() {
  const theme = userStore.useStore((u) => u.theme);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => document.documentElement.classList.toggle("dark", theme === "dark" || (theme === "system" && mq.matches));
    apply();
    try {
      localStorage.setItem("stool:theme", theme);
    } catch {}
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [theme]);
  return null;
}

export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  }, []);
  return null;
}
