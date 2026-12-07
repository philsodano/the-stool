"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { useTown } from "@/lib/client/data-context";
import { userStore, type ThemePref } from "@/lib/client/user-store";
import { getBrowserSupabase } from "@/lib/supabase/client";
import { hasSupabase } from "@/lib/config";
import { eventOccurrences, specialViews, venueViews } from "@/lib/derive";
import { addDays, formatDateShort } from "@/lib/engine/time";
import { SeedSeenOnFavorite, useFavoriteUpdates } from "@/components/favorites-updates";
import { EventRow, SpecialRow, VenueCard } from "@/components/cards";
import { Button, Card, Chip, EmptyState, Field, SectionHeader, inputClass } from "@/components/ui";

export function ProfileScreen() {
  const { data, now, towns } = useTown();
  const user = userStore.useStore();
  const updates = useFavoriteUpdates();
  const favorites = useMemo(() => venueViews(data, now).filter((v) => user.favorites.includes(v.venue.id)), [data, now, user.favorites]);
  const savedSpecials = useMemo(() => specialViews(data, now).filter((s) => user.savedSpecials.includes(s.special.id)), [data, now, user.savedSpecials]);
  const savedEvents = useMemo(
    () => eventOccurrences(data, now, now.date, addDays(now.date, 90)).filter((e) => user.savedEvents.includes(`${e.event.id}@${e.occurrence.date}`)),
    [data, now, user.savedEvents],
  );

  return (
    <div className="space-y-10">
      <SeedSeenOnFavorite />
      <header>
        <p className="eyebrow">Your Stool</p>
        <h1 className="font-display text-4xl font-semibold">Profile</h1>
        <p className="mt-1 text-sm text-muted">No account needed. Saves live on this device{hasSupabase ? " until you sign in" : ""}.</p>
      </header>

      <Account />

      {updates.items.length > 0 && (
        <section aria-labelledby="updates">
          <SectionHeader id="updates" eyebrow={`${updates.items.length} new`} title="From your favorites" action={<button onClick={updates.markSeen} className="text-sm font-semibold text-accent">Mark all seen</button>} />
          <Card className="divide-y divide-line">
            {updates.items.slice(0, 10).map((i) => (
              <Link key={i.id} href={`/bars/${i.venue.slug}`} className="flex justify-between gap-3 px-4 py-3 hover:bg-surface-2">
                <span><span className="font-semibold">{i.venue.name}</span> posted {i.kind === "event" ? "an event" : "a special"}: {i.title}</span>
                <span aria-hidden>→</span>
              </Link>
            ))}
          </Card>
        </section>
      )}

      <section aria-labelledby="favs">
        <SectionHeader id="favs" eyebrow={`${favorites.length}`} title="Favorite bars" />
        {favorites.length ? <div className="grid gap-3 sm:grid-cols-2">{favorites.map((v) => <VenueCard key={v.venue.id} view={v} />)}</div> : <EmptyState title="No favorites yet" body="Tap the heart on any bar to follow its specials and events." action={<Link className="font-semibold text-accent" href="/explore">Explore bars →</Link>} />}
      </section>

      <section aria-labelledby="saved-specials">
        <SectionHeader id="saved-specials" eyebrow={`${savedSpecials.length}`} title="Saved specials" />
        {savedSpecials.length ? <Card className="px-4"><ul className="divide-y divide-line">{savedSpecials.map((s) => <SpecialRow key={s.special.id} view={s} />)}</ul></Card> : <EmptyState title="No saved specials" />}
      </section>

      <section aria-labelledby="saved-events">
        <SectionHeader id="saved-events" eyebrow={`${savedEvents.length}`} title="Saved events" />
        {savedEvents.length ? <Card className="px-4"><ul className="divide-y divide-line">{savedEvents.map((e) => <EventRow key={`${e.event.id}-${e.occurrence.date}`} view={e} showDate />)}</ul></Card> : <EmptyState title="No saved events" />}
      </section>

      <section aria-labelledby="prefs" className="space-y-4">
        <SectionHeader id="prefs" title="Preferences" />
        <Card className="space-y-5 p-4">
          <div>
            <p className="mb-2 text-sm font-semibold">College town</p>
            <div className="flex flex-wrap gap-2">
              {towns.map((t) => (
                <Chip key={t.slug} active={t.slug === data.town.slug} disabled={t.status !== "live"} onClick={() => { document.cookie = `stool_town=${t.slug}; path=/; max-age=31536000; samesite=lax`; userStore.set((u) => ({ ...u, preferredTown: t.slug })); location.reload(); }}>
                  {t.name}, {t.state}{t.status !== "live" ? " (soon)" : ""}
                </Chip>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 text-sm font-semibold">Appearance</p>
            <div className="flex gap-2">
              {(["system", "light", "dark"] as ThemePref[]).map((t) => (
                <Chip key={t} active={user.theme === t} onClick={() => userStore.set((u) => ({ ...u, theme: t }))} className="capitalize">{t}</Chip>
              ))}
            </div>
          </div>
          <Notifications />
        </Card>
      </section>

      <section aria-labelledby="privacy" className="space-y-3">
        <SectionHeader id="privacy" title="Privacy & reports" />
        <Card className="space-y-3 p-4 text-sm">
          <p>Location is only used when you tap a distance filter, stays on your device, and is never stored. Analytics count page views per bar without user ids.</p>
          {user.submittedReports.length > 0 && (
            <div>
              <p className="font-semibold">Your reports</p>
              <ul className="mt-1 space-y-1 text-muted">{user.submittedReports.map((r) => <li key={r.id}>{formatDateShort(r.at.slice(0, 10))}: {r.target} ({r.reason.replace(/_/g, " ")})</li>)}</ul>
            </div>
          )}
          <Button variant="secondary" size="sm" onClick={() => { if (confirm("Clear favorites, saves and preferences on this device?")) userStore.reset(); }}>Clear my data on this device</Button>
          <p className="text-xs text-muted"><Link className="underline" href="/legal/privacy">Privacy policy</Link> · <Link className="underline" href="/legal/terms">Terms</Link></p>
        </Card>
      </section>
    </div>
  );
}

function Notifications() {
  const notify = userStore.useStore((u) => u.notify);
  const [perm, setPerm] = useState<string>("default");
  useEffect(() => setPerm(typeof Notification === "undefined" ? "unsupported" : Notification.permission), []);
  const set = (k: keyof typeof notify) => userStore.set((u) => ({ ...u, notify: { ...u.notify, [k]: !u.notify[k] } }));
  return (
    <div>
      <p className="mb-2 text-sm font-semibold">Notifications</p>
      <div className="space-y-2 text-sm">
        {([
          ["favoritesNewSpecials", "When a favorite bar posts a new special"],
          ["favoritesNewEvents", "When a favorite bar announces an event"],
          ["weeklyDigest", "Weekly digest (needs an account)"],
        ] as const).map(([k, label]) => (
          <label key={k} className="flex items-center justify-between gap-3">
            <span>{label}</span>
            <input type="checkbox" checked={notify[k]} onChange={() => set(k)} className="h-5 w-5 accent-[var(--accent)]" />
          </label>
        ))}
      </div>
      <p className="mt-3 text-xs text-muted">
        In-app alerts work now. Phone push alerts need the server push setup (not configured in this build).
        {perm === "default" && (
          <> <button className="font-semibold text-accent underline" onClick={async () => setPerm(await Notification.requestPermission())}>Allow browser notifications</button></>
        )}
        {perm === "granted" && " Browser notifications allowed."}
      </p>
    </div>
  );
}

function Account() {
  const sb = getBrowserSupabase();
  const [user, setUser] = useState<User | null>(null);
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [err, setErr] = useState("");
  useEffect(() => {
    if (!sb) return;
    void sb.auth.getUser().then(({ data }) => setUser(data.user));
    const { data } = sb.auth.onAuthStateChange((_e, s) => setUser(s?.user ?? null));
    return () => data.subscription.unsubscribe();
  }, [sb]);

  if (!sb)
    return (
      <Card className="p-4 text-sm">
        <p className="font-semibold">Accounts</p>
        <p className="mt-1 text-muted">Optional sign-in (email link) turns on when this deployment is connected to Supabase. Until then everything you save stays on this device.</p>
      </Card>
    );
  if (user)
    return (
      <Card className="flex items-center justify-between p-4 text-sm">
        <span>Signed in as <strong>{user.email}</strong></span>
        <Button size="sm" variant="secondary" onClick={() => sb.auth.signOut()}>Sign out</Button>
      </Card>
    );
  return (
    <Card className="p-4">
      <form
        className="space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setState("sending");
          const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: `${location.origin}/auth/callback?next=/profile` } });
          if (error) { setErr(error.message); setState("error"); } else setState("sent");
        }}
      >
        <Field label="Sign in or create an account (optional)" hint="We'll email you a one-time link. No password.">
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} placeholder="you@udel.edu" autoComplete="email" />
        </Field>
        {state === "sent" ? <p className="text-sm text-live">Check your email for the sign-in link.</p> : <Button type="submit" disabled={state === "sending"}>{state === "sending" ? "Sending…" : "Email me a link"}</Button>}
        {state === "error" && <p className="text-sm text-danger">{err}</p>}
      </form>
    </Card>
  );
}
