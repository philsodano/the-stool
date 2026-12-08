"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useTown } from "@/lib/client/data-context";
import { userStore } from "@/lib/client/user-store";
import {
  compareRank,
  isPinned,
  eventOccurrences,
  happyHourViews,
  isOnDay,
  specialViews,
  venueViews,
  weekFrom,
  type HappyHourView,
  type SpecialView,
  type VenueView,
} from "@/lib/derive";
import { addDays, DAY_NAMES, formatDays, formatMinutes, formatRange } from "@/lib/engine/time";
import type { DealType } from "@/lib/types";
import { SearchBox } from "@/components/filters";
import { EventRow, Price, SpecialRow, VenueCard, VenueTraits, VerifiedCheck } from "@/components/cards";
import { OpenBadge, TimingBadge } from "@/components/status";
import { SourceNote } from "@/components/source-note";
import { SaveButton } from "@/components/save-button";
import { ButtonLink, Card, Chip, EmptyState, SectionHeader, cx } from "@/components/ui";

type Tab = "all" | "drinks" | "food" | "events" | "favorites";
const TABS: { key: Tab; label: string }[] = [
  { key: "all", label: "All" },
  { key: "drinks", label: "Drinks" },
  { key: "food", label: "Food" },
  { key: "events", label: "Live music" },
  { key: "favorites", label: "Favorites" },
];
const DRINK_TYPES: DealType[] = ["beer", "spirits", "non_alcoholic"];

function greeting(minutes: number) {
  if (minutes < 5 * 60) return "Still out?";
  if (minutes < 12 * 60) return "Planning tonight?";
  if (minutes < 17 * 60) return "Where to after class?";
  return "Where should we go tonight?";
}

interface VenueDeals {
  view: VenueView;
  happyHours: HappyHourView[];
  specials: SpecialView[];
}

const DONE = new Set(["ended", "expired", "unavailable"]);
/** A bar whose deals for the day are all over (or the bar is closed) drops to the bottom. */
const allDone = (d: VenueDeals) => [...d.happyHours.map((h) => h.status.timing), ...d.specials.map((s) => s.status.timing)].every((t) => DONE.has(t)) ? 1 : 0;

export function HomeScreen() {
  const { data, now } = useTown();
  const favorites = userStore.useStore((u) => u.favorites);
  const [tab, setTab] = useState<Tab>("all");
  const [query, setQuery] = useState("");
  const week = weekFrom(now);
  const [day, setDay] = useState(0);
  const date = week[day].date;
  const q = query.trim().toLowerCase();

  const venues = useMemo(() => venueViews(data, now), [data, now]);
  const byId = useMemo(() => new Map(venues.map((v) => [v.venue.id, v])), [venues]);
  const hhs = useMemo(() => happyHourViews(data, now, date).filter((h) => isOnDay(h.status)), [data, now, date]);
  const specials = useMemo(() => specialViews(data, now, date).filter((s) => isOnDay(s.status)), [data, now, date]);
  const hhLive = useMemo(() => happyHourViews(data, now).filter((h) => h.status.timing === "active" && h.status.live), [data, now]);

  const matchesQuery = (v: VenueView, titles: string[]) => !q || [v.venue.name, ...v.venue.atmosphere, ...titles].join(" ").toLowerCase().includes(q);

  const grouped = useMemo(() => {
    const pickSpecial = (s: SpecialView) =>
      tab === "food" ? s.special.dealTypes.includes("food")
      : tab === "drinks" ? !s.special.happyHourId && s.special.dealTypes.some((t) => DRINK_TYPES.includes(t))
      : !s.special.happyHourId;
    const map = new Map<string, VenueDeals>();
    const slot = (id: string) => {
      const view = byId.get(id);
      if (!view) return null;
      if (!map.has(id)) map.set(id, { view, happyHours: [], specials: [] });
      return map.get(id)!;
    };
    if (tab !== "food") for (const h of hhs) slot(h.venue.id)?.happyHours.push(h);
    for (const s of specials) if (pickSpecial(s)) slot(s.venue.id)?.specials.push(s);
    // Top-ranked bars always get their slot (and every favorite does on the Favorites tab), deals or not.
    for (const v of venues) if (tab === "favorites" ? favorites.includes(v.venue.id) : isPinned(v.venue)) slot(v.venue.id);
    const pinned = (d: VenueDeals) => (isPinned(d.view.venue) ? 0 : 1);
    return [...map.values()]
      .filter((d) => tab !== "favorites" || favorites.includes(d.view.venue.id))
      .filter((d) => matchesQuery(d.view, [...d.specials.map((s) => s.special.title), ...d.happyHours.flatMap((h) => h.items.map((i) => i.title))]))
      .sort((a, b) => pinned(a) - pinned(b) || (pinned(a) ? allDone(a) - allDone(b) : 0) || compareRank(a.view.venue, b.view.venue));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, hhs, specials, byId, favorites, q, venues]);

  const events = useMemo(() => {
    const list = eventOccurrences(data, now, date, date).filter((e) => !(day === 0 && e.status?.timing === "ended"));
    return list.filter((e) => !q || `${e.event.title} ${e.event.performer ?? ""} ${e.venue.name}`.toLowerCase().includes(q));
  }, [data, now, date, day, q]);
  const pinnedVenues = venues.filter((v) => isPinned(v.venue) && (!q || v.venue.name.toLowerCase().includes(q) || events.some((e) => e.venue.id === v.venue.id)));
  const otherEvents = events.filter((e) => !pinnedVenues.some((v) => v.venue.id === e.venue.id));
  const comingUp = useMemo(
    () => eventOccurrences(data, now, addDays(date, 1), addDays(now.date, 60)).filter((e) => e.event.schedule.kind === "one_time").slice(0, 6),
    [data, now, date],
  );
  const featured = venues.filter((v) => v.venue.featured || v.venue.sponsored);
  const dayLabel = day === 0 ? "today" : DAY_NAMES[week[day].weekday];

  return (
    <div className="space-y-6">
      <section aria-labelledby="hero-title" className="pt-2">
        <p className="eyebrow">{DAY_NAMES[now.weekday]} · {formatMinutes(now.minutes)} in {data.town.name}</p>
        <h1 id="hero-title" className="font-display mt-1 text-4xl leading-[1.05] font-semibold sm:text-5xl">{greeting(now.minutes)}</h1>
        <p className="mt-2 text-muted">
          {hhLive.length > 0
            ? `${hhLive.length} happy hour${hhLive.length > 1 ? "s" : ""} on right now.`
            : `${venues.filter((v) => v.open.state === "open").length} of ${venues.length} spots open right now.`}
        </p>
        <div className="mt-4"><SearchBox value={query} onChange={setQuery} /></div>
      </section>

      <div className="sticky top-14 z-20 -mx-4 space-y-2 border-b border-line bg-bg/95 px-4 pt-1 pb-3 backdrop-blur">
        <div className="grid grid-cols-5 gap-1 rounded-2xl bg-surface p-1 ring-1 ring-line" role="tablist" aria-label="What are you looking for?">
          {TABS.map((t) => (
            <button
              key={t.key}
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => setTab(t.key)}
              className={cx(
                "h-10 rounded-xl px-1 text-[13px] leading-tight font-semibold transition-colors",
                tab === t.key ? "bg-brand text-brand-ink" : "text-ink hover:bg-surface-2",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="scrollbar-none flex gap-1.5 overflow-x-auto" role="tablist" aria-label="Day">
          {week.map((w, i) => (
            <Chip key={w.date} role="tab" aria-selected={i === day} active={i === day} className="h-8 px-3 text-xs" onClick={() => setDay(i)}>{w.label}</Chip>
          ))}
        </div>
      </div>

      {tab === "events" ? (
        <section className="space-y-6">
          <div>
            <SectionHeader title={day === 0 ? "Tonight" : DAY_NAMES[week[day].weekday]} eyebrow="Live music, trivia & events" action={<Link href="/events" className="text-sm font-semibold text-accent">Calendar →</Link>} />
            <div className="space-y-3">
              {pinnedVenues.map((v) => {
                const mine = events.filter((e) => e.venue.id === v.venue.id);
                return (
                  <Card key={v.venue.id} className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link href={`/bars/${v.venue.slug}`} className="font-display text-xl leading-tight font-semibold hover:underline">{v.venue.name}</Link>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5"><OpenBadge status={v.open} /><span className="text-xs text-muted">{v.open.label}</span></div>
                      </div>
                      <SaveButton list="favorites" id={v.venue.id} establishmentId={v.venue.id} label={v.venue.name} />
                    </div>
                    {mine.length ? (
                      <ul className="mt-1 divide-y divide-line">{mine.map((e) => <EventRow key={`${e.event.id}-${e.occurrence.date}`} view={e} />)}</ul>
                    ) : (
                      <p className="mt-2 text-sm text-muted">No events posted for {dayLabel === "today" ? "tonight" : dayLabel}.</p>
                    )}
                  </Card>
                );
              })}
              {otherEvents.length > 0 && (
                <Card className="px-4"><ul className="divide-y divide-line">{otherEvents.map((e) => <EventRow key={`${e.event.id}-${e.occurrence.date}`} view={e} />)}</ul></Card>
              )}
              {pinnedVenues.length === 0 && otherEvents.length === 0 && (
                <EmptyState title={`Nothing posted for ${dayLabel}`} body="Trivia, bingo, karaoke and live music show up here when venues publish them." />
              )}
            </div>
          </div>
          {comingUp.length > 0 && !q && (
            <div>
              <SectionHeader title="Coming up" />
              <Card className="px-4"><ul className="divide-y divide-line">{comingUp.map((e) => <EventRow key={`${e.event.id}-${e.occurrence.date}`} view={e} showDate />)}</ul></Card>
            </div>
          )}
        </section>
      ) : (
        <section className="space-y-3">
          {tab === "favorites" && favorites.length === 0 ? (
            <EmptyState title="No favorite spots yet" body="Tap the heart on any bar to keep it here with its deals for the day." action={<ButtonLink href="/explore" variant="secondary">Browse bars</ButtonLink>} />
          ) : grouped.length ? (
            grouped.map((d) => <VenueDealsCard key={d.view.venue.id} deals={d} tab={tab} dayLabel={dayLabel} />)
          ) : (
            <EmptyState
              title={q ? "No matches" : `No ${tab === "food" ? "food deals" : tab === "drinks" ? "drink deals" : "deals"} posted for ${dayLabel}`}
              body={q ? "Try another search." : "Most Main Street happy hours run weekdays, roughly 3–6 PM. Try another day."}
            />
          )}
          {tab === "all" && featured.length > 0 && !q && (
            <div className="pt-6">
              <SectionHeader eyebrow="Editor's picks" title="Featured spots" />
              <p className="-mt-2 mb-3 text-xs text-muted">Picks are editorial and unpaid. Paid placements are always labeled &ldquo;Sponsored&rdquo;.</p>
              <div className="grid gap-3 sm:grid-cols-2">{featured.map((v) => <VenueCard key={v.venue.id} view={v} />)}</div>
            </div>
          )}
        </section>
      )}

      <section className="rounded-[var(--radius-card)] bg-brand p-5 text-brand-ink">
        <p className="font-display text-lg font-semibold">Run a bar in {data.town.name}?</p>
        <p className="mt-1 text-sm text-brand-ink/80">Claim your listing free and post specials from your phone.</p>
        <ButtonLink href="/business" variant="gold" size="sm" className="mt-3">Claim your bar</ButtonLink>
      </section>
    </div>
  );
}

function VenueDealsCard({ deals, tab, dayLabel }: { deals: VenueDeals; tab: Tab; dayLabel: string }) {
  const { view, happyHours, specials } = deals;
  const { venue } = view;
  const shown = tab === "all" ? specials.slice(0, 4) : specials.slice(0, 6);
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link href={`/bars/${venue.slug}`} className="font-display text-xl leading-tight font-semibold hover:underline">{venue.name}</Link>
          {venue.verifiedBusiness && <VerifiedCheck className="ml-1 inline-block align-[-2px]" />}
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <OpenBadge status={view.open} />
            <span className="text-xs text-muted">{view.open.label}</span>
          </div>
          <VenueTraits venue={venue} className="mt-2" />
        </div>
        <SaveButton list="favorites" id={venue.id} establishmentId={venue.id} label={venue.name} />
      </div>

      {happyHours.map((h) => (
        <div key={h.happyHour.id} className={cx("mt-3 rounded-xl border p-3", h.status.timing === "active" && h.status.live ? "border-gold/60 bg-gold/5" : "border-line")}>
          <div className="flex items-start justify-between gap-2">
            <p className="text-sm">
              <span className="font-semibold">{h.happyHour.title}</span>
              <span className="text-muted"> · {formatDays(h.happyHour.schedule.days)} {formatRange(h.happyHour.schedule.start, h.happyHour.schedule.end, true)}</span>
            </p>
            <TimingBadge status={h.status} kind="happy_hour" />
          </div>
          {h.items.length > 0 ? (
            <ul className="mt-2 space-y-1">
              {h.items
                .slice(0, 5)
                .map((i) => (
                  <li key={i.id} className="flex items-baseline justify-between gap-3 text-sm">
                    <span>{i.title}{i.meta.confidence !== "confirmed" && <span className="ml-1 text-xs text-warn">(unconfirmed)</span>}</span>
                    <Price price={i.price} priceText={i.priceText} />
                  </li>
                ))}
              {h.items.length > 5 && <li className="text-xs text-muted"><Link href={`/bars/${venue.slug}`} className="underline">+{h.items.length - 5} more</Link></li>}
            </ul>
          ) : (
            <p className="mt-1 text-xs text-muted">{h.happyHour.notes ?? "Items and prices not posted."}</p>
          )}
          <SourceNote className="mt-2" meta={h.happyHour.meta} report={{ establishmentId: venue.id, targetType: "happy_hour", targetId: h.happyHour.id, label: `${h.happyHour.title} at ${venue.name}` }} />
        </div>
      ))}

      {happyHours.length === 0 && specials.length === 0 && (
        <p className="mt-3 rounded-xl border border-dashed border-line px-3 py-2.5 text-sm text-muted">
          No {tab === "food" ? "food deals" : tab === "drinks" ? "drink deals or happy hour" : "deals"} posted for {dayLabel}.{" "}
          <Link href={`/bars/${venue.slug}`} className="font-semibold text-accent">See the bar →</Link>
        </p>
      )}
      {shown.length > 0 && <ul className="mt-1 divide-y divide-line">{shown.map((s) => <SpecialRow key={s.special.id} view={s} showVenue={false} />)}</ul>}
      {specials.length > shown.length && (
        <Link href={`/bars/${venue.slug}`} className="mt-1 block text-sm font-semibold text-accent">+{specials.length - shown.length} more deals →</Link>
      )}
    </Card>
  );
}
