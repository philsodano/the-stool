"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useTown } from "@/lib/client/data-context";
import { useUserLocation } from "@/lib/client/location";
import {
  eventOccurrences,
  happyHourViews,
  isOnDay,
  specialViews,
  venueMatches,
  venueViews,
  weekFrom,
  type FilterKey,
} from "@/lib/derive";
import { addDays, DAY_NAMES, formatDateLong, formatMinutes } from "@/lib/engine/time";
import { FilterChips, SearchBox, useToggleSet } from "@/components/filters";
import { EventRow, HappyHourCard, SpecialRow, VenueCard } from "@/components/cards";
import { Badge, ButtonLink, Card, Chip, EmptyState, SectionHeader } from "@/components/ui";

function greeting(minutes: number) {
  if (minutes < 5 * 60) return "Still out?";
  if (minutes < 12 * 60) return "Planning tonight?";
  if (minutes < 17 * 60) return "Where to after class?";
  return "Where should we go tonight?";
}

export function HomeScreen() {
  const { data, now } = useTown();
  const loc = useUserLocation();
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<Set<FilterKey>>(new Set());
  const toggle = useToggleSet(filters, setFilters);
  const week = weekFrom(now);
  const [day, setDay] = useState(0);
  const dayDate = week[day].date;

  const venues = useMemo(() => venueViews(data, now, loc.loc), [data, now, loc.loc]);
  const todaySpecials = useMemo(() => specialViews(data, now), [data, now]);
  const hh = useMemo(() => happyHourViews(data, now), [data, now]);
  const hhLive = hh.filter((h) => h.status.timing === "active" && h.status.live);
  const hhMaybe = hh.filter((h) => h.status.timing === "active" && !h.status.live);
  const hhLater = hh.filter((h) => h.status.timing === "starts_soon" || h.status.timing === "upcoming");
  const daySpecials = useMemo(
    () => specialViews(data, now, dayDate).filter((s) => isOnDay(s.status) && !s.special.happyHourId),
    [data, now, dayDate],
  );
  const dayHH = useMemo(() => happyHourViews(data, now, dayDate).filter((h) => isOnDay(h.status)), [data, now, dayDate]);
  const tonight = useMemo(() => {
    const tomorrow = addDays(now.date, 1);
    // "Tonight" includes anything today that hasn't ended, plus after-midnight carry-over.
    return eventOccurrences(data, now, now.date, now.date).filter((e) => !e.status || e.status.timing !== "ended").concat(
      now.minutes < 5 * 60 ? [] : eventOccurrences(data, now, tomorrow, tomorrow).filter((e) => e.occurrence.start !== null && e.occurrence.start < 3 * 60),
    );
  }, [data, now]);
  const upcoming = useMemo(
    () => eventOccurrences(data, now, addDays(now.date, 1), addDays(now.date, 60)).filter((e) => e.event.schedule.kind === "one_time").slice(0, 6),
    [data, now],
  );
  const notices = data.establishments.flatMap((e) => {
    const exc = e.exceptions.filter((x) => x.endDate >= now.date && x.startDate <= addDays(now.date, 21)).map((x) => ({ venue: e, title: x.label, id: x.id }));
    const ann = e.announcements.filter((a) => !a.expiresAt || a.expiresAt >= now.date).map((a) => ({ venue: e, title: a.title, id: a.id }));
    return [...exc, ...ann];
  });

  const filtering = filters.size > 0 || query.trim().length > 0;
  const results = filtering ? venues.filter((v) => venueMatches(v, filters, todaySpecials, query)) : [];
  const featured = venues.filter((v) => v.venue.featured || v.venue.sponsored);

  return (
    <div className="space-y-10">
      <section aria-labelledby="hero-title" className="pt-2">
        <p className="eyebrow">
          {DAY_NAMES[now.weekday]} · {formatMinutes(now.minutes)} in {data.town.name} · {data.college.shortName}
        </p>
        <h1 id="hero-title" className="font-display mt-1 text-4xl leading-[1.05] font-semibold sm:text-5xl">
          {greeting(now.minutes)}
        </h1>
        <p className="mt-2 max-w-xl text-muted">
          {hhLive.length > 0
            ? `${hhLive.length} happy hour${hhLive.length > 1 ? "s" : ""} on right now along ${data.town.coverageArea}.`
            : hhLater.length > 0
              ? `No confirmed happy hours on right now. Next up: ${hhLater[0].venue.name} at ${formatMinutes(hhLater[0].status.occurrence!.start!)}.`
              : `${venues.filter((v) => v.open.state === "open").length} of ${venues.length} listed spots are open right now.`}
        </p>
        <div className="mt-5 space-y-3">
          <SearchBox value={query} onChange={setQuery} />
          <FilterChips active={filters} onToggle={toggle} />
        </div>
      </section>

      {filtering ? (
        <section aria-labelledby="results-title">
          <SectionHeader id="results-title" eyebrow={`${results.length} match${results.length === 1 ? "" : "es"}`} title="Results" action={<button className="text-sm font-semibold text-accent" onClick={() => { setFilters(new Set()); setQuery(""); }}>Clear</button>} />
          {filters.has("nearby") && loc.status === "denied" && <p className="mb-3 text-sm text-warn">Location is off, so distance can&apos;t be measured. Everything else still works.</p>}
          {filters.has("no_cover") && <p className="mb-3 text-xs text-muted">&ldquo;No cover&rdquo; only shows venues that have published that they don&apos;t charge one.</p>}
          {results.length ? (
            <div className="grid gap-3 sm:grid-cols-2">{results.map((v) => <VenueCard key={v.venue.id} view={v} />)}</div>
          ) : (
            <EmptyState title="Nothing matches all of those" body="Try removing a filter. Many venues haven't published outdoor seating or cover info yet, so those filters are strict." />
          )}
        </section>
      ) : (
        <>
          <section aria-labelledby="hh-now">
            <SectionHeader id="hh-now" eyebrow="Right now" title="Happy hours on now" action={<Link href="/specials" className="text-sm font-semibold text-accent">All specials →</Link>} />
            {hhLive.length > 0 ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{hhLive.map((h) => <HappyHourCard key={h.happyHour.id} view={h} />)}</div>
            ) : (
              <EmptyState
                title="No confirmed happy hours right now"
                body={hhLater.length ? `Next: ${hhLater.map((h) => `${h.venue.name} ${formatMinutes(h.status.occurrence!.start!)}`).slice(0, 3).join(" · ")}` : "Most Main Street happy hours run weekdays, roughly 3–6 PM. Check another day below."}
              />
            )}
            {hhMaybe.length > 0 && (
              <div className="mt-4">
                <p className="mb-2 text-sm font-semibold">Possibly on now, but our sources disagree or are unconfirmed:</p>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{hhMaybe.map((h) => <HappyHourCard key={h.happyHour.id} view={h} compact />)}</div>
              </div>
            )}
          </section>

          {hhLater.length > 0 && (
            <section aria-labelledby="hh-later">
              <SectionHeader id="hh-later" eyebrow="Later today" title="Upcoming happy hours" />
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{hhLater.map((h) => <HappyHourCard key={h.happyHour.id} view={h} compact />)}</div>
            </section>
          )}

          {notices.length > 0 && (
            <section aria-labelledby="notices">
              <SectionHeader id="notices" eyebrow="Heads up" title="Schedule changes" />
              <Card className="divide-y divide-line">
                {notices.map((n) => (
                  <Link key={n.id} href={`/bars/${n.venue.slug}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-surface-2">
                    <span>
                      <span className="font-semibold">{n.venue.name}</span>
                      <span className="block text-sm text-muted">{n.title}</span>
                    </span>
                    <span aria-hidden className="text-muted">→</span>
                  </Link>
                ))}
              </Card>
            </section>
          )}

          <section aria-labelledby="by-day">
            <SectionHeader id="by-day" eyebrow={day === 0 ? "Today" : formatDateLong(dayDate)} title="Food & drink specials" action={<Link href={`/specials?day=${day}`} className="text-sm font-semibold text-accent">See all →</Link>} />
            <div className="scrollbar-none -mx-4 mb-3 flex gap-2 overflow-x-auto px-4" role="tablist" aria-label="Day of week">
              {week.map((w, i) => (
                <Chip key={w.date} role="tab" aria-selected={i === day} active={i === day} onClick={() => setDay(i)}>
                  {w.label}
                </Chip>
              ))}
            </div>
            <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
              <div>
                <p className="mb-2 text-sm font-semibold">Happy hours {day === 0 ? "today" : `on ${DAY_NAMES[week[day].weekday]}`}</p>
                {dayHH.length ? (
                  <ul className="space-y-2">
                    {dayHH.map((h) => (
                      <li key={h.happyHour.id}>
                        <Link href={`/bars/${h.venue.slug}`} className="flex items-center justify-between rounded-xl border border-line bg-surface px-3 py-2.5 hover:bg-surface-2">
                          <span>
                            <span className="font-semibold">{h.venue.name}</span>
                            <span className="block text-sm text-muted">
                              {h.happyHour.schedule.start ? formatMinutes(h.status.occurrence?.start ?? 0) : ""} – {h.status.occurrence?.end != null ? formatMinutes(h.status.occurrence.end) : "close"}
                              {h.happyHour.meta.confidence !== "confirmed" ? " · times disputed" : ""}
                            </span>
                          </span>
                          {h.status.timing === "unavailable" ? <Badge tone="danger">Closed</Badge> : h.status.timing === "active" && h.status.live ? <Badge tone="gold" dot>Now</Badge> : null}
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <EmptyState title="No happy hours listed this day" />
                )}
              </div>
              <div>
                <p className="mb-2 text-sm font-semibold">Daily deals</p>
                {daySpecials.length ? (
                  <Card className="px-4">
                    <ul className="divide-y divide-line">{daySpecials.slice(0, 8).map((s) => <SpecialRow key={s.special.id} view={s} />)}</ul>
                    {daySpecials.length > 8 && (
                      <Link href={`/specials?day=${day}`} className="block border-t border-line py-3 text-center text-sm font-semibold text-accent">
                        {daySpecials.length - 8} more →
                      </Link>
                    )}
                  </Card>
                ) : (
                  <EmptyState title="No daily deals posted for this day" />
                )}
              </div>
            </div>
          </section>

          <section aria-labelledby="tonight">
            <SectionHeader id="tonight" eyebrow="Tonight" title="Live music & events" action={<Link href="/events" className="text-sm font-semibold text-accent">Calendar →</Link>} />
            {tonight.length ? (
              <Card className="px-4">
                <ul className="divide-y divide-line">{tonight.map((e) => <EventRow key={`${e.event.id}-${e.occurrence.date}`} view={e} />)}</ul>
              </Card>
            ) : (
              <EmptyState title="Nothing posted for tonight" body="Venues that publish trivia, bingo, karaoke and live music schedules show up here automatically." />
            )}
          </section>

          {featured.length > 0 && (
            <section aria-labelledby="featured">
              <SectionHeader id="featured" eyebrow="Editor's picks" title={`Around ${data.town.coverageArea}`} action={<Link href="/explore" className="text-sm font-semibold text-accent">Directory →</Link>} />
              <p className="-mt-2 mb-3 text-xs text-muted">Picks are editorial and unpaid. Paid placements are always labeled &ldquo;Sponsored&rdquo;.</p>
              <div className="grid gap-3 sm:grid-cols-2">{featured.map((v) => <VenueCard key={v.venue.id} view={v} />)}</div>
            </section>
          )}

          <section aria-labelledby="upcoming">
            <SectionHeader id="upcoming" eyebrow="Coming up" title="Upcoming events" />
            {upcoming.length ? (
              <Card className="px-4">
                <ul className="divide-y divide-line">{upcoming.map((e) => <EventRow key={`${e.event.id}-${e.occurrence.date}`} view={e} showDate />)}</ul>
              </Card>
            ) : (
              <EmptyState title="No dated events posted yet" />
            )}
          </section>

          <section className="rounded-[var(--radius-card)] bg-brand p-6 text-brand-ink">
            <p className="eyebrow !text-gold">The Stool for Business</p>
            <h2 className="font-display mt-1 text-2xl font-semibold">Run a bar in {data.town.name}?</h2>
            <p className="mt-1 max-w-xl text-brand-ink/80">Claim your listing to post specials from your phone in under a minute. Verification confirms you actually run the place; it&apos;s free and can&apos;t be bought.</p>
            <ButtonLink href="/business" variant="gold" className="mt-4">Claim your bar</ButtonLink>
          </section>
        </>
      )}
    </div>
  );
}
