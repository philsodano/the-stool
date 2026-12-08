"use client";
import { useMemo, useState } from "react";
import { useTown } from "@/lib/client/data-context";
import { useUserLocation } from "@/lib/client/location";
import { happyHourViews, isOnDay, matchesSearch, specialMatches, specialViews, venueMatches, venueViews, weekFrom, type FilterKey, type SpecialView } from "@/lib/derive";
import { timingRank } from "@/lib/engine/engine";
import { DAY_NAMES, formatDateLong } from "@/lib/engine/time";
import type { SpecialCategory } from "@/lib/types";
import { FilterChips, SearchBox, useToggleSet } from "@/components/filters";
import { HappyHourCard, SpecialRow } from "@/components/cards";
import { Card, Chip, EmptyState, SectionHeader } from "@/components/ui";

const GROUPS: { key: SpecialCategory[]; title: string }[] = [
  { key: ["daily", "game_day", "seasonal", "one_time"], title: "Drink specials" },
  { key: ["food"], title: "Food deals" },
  { key: ["late_night"], title: "Late night" },
  { key: ["brunch"], title: "Brunch" },
];

export function SpecialsScreen({ initialDay, initialNow }: { initialDay: number; initialNow: boolean }) {
  const { data, now } = useTown();
  const loc = useUserLocation();
  const week = weekFrom(now);
  const [day, setDay] = useState(initialDay);
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<Set<FilterKey>>(new Set(initialNow ? ["happy_hour_now"] : []));
  const toggle = useToggleSet(filters, setFilters);
  const date = week[day].date;
  const isToday = day === 0;

  const venues = useMemo(() => new Map(venueViews(data, now, loc.loc).map((v) => [v.venue.id, v])), [data, now, loc.loc]);
  const hh = useMemo(
    () =>
      happyHourViews(data, now, date).filter((h) => {
        if (!isOnDay(h.status)) return false;
        if (filters.has("happy_hour_now") && h.status.timing !== "active") return false;
        const v = venues.get(h.venue.id);
        const q = query.trim().toLowerCase();
        if (q && !matchesSearch(`${h.venue.name} happy hour ${h.happyHour.title} ${h.items.map((i) => i.title).join(" ")}`, q)) return false;
        const dealFilters = (["food", "beer"] as FilterKey[]).filter((f) => filters.has(f));
        if (dealFilters.length && (h.happyHour.menuOnly || !h.items.some((i) => specialMatches({ special: i, venue: h.venue, happyHour: h.happyHour, status: h.status }, new Set(dealFilters), undefined)))) return false;
        const venueOnly = new Set([...filters].filter((f) => !["food", "beer", "happy_hour_now"].includes(f)));
        return !v || venueMatches(v, venueOnly, [], "");
      }).sort((a, b) => Number(!!a.happyHour.menuOnly) - Number(!!b.happyHour.menuOnly)),
    [data, now, date, filters, query, venues],
  );
  const hhDeals = hh.filter((h) => !h.happyHour.menuOnly).length;
  const specials = useMemo(
    () =>
      specialViews(data, now, date)
        .filter((s) => !s.special.happyHourId && isOnDay(s.status) && specialMatches(s, filters, venues.get(s.venue.id), query))
        .sort((a, b) => timingRank(a.status.timing) - timingRank(b.status.timing) || (a.special.price ?? 999) - (b.special.price ?? 999)),
    [data, now, date, filters, query, venues],
  );
  const unscheduled = useMemo(() => specialViews(data, now).filter((s) => s.status.timing === "unscheduled"), [data, now]);

  const grouped = GROUPS.map((g) => ({ ...g, items: specials.filter((s) => g.key.includes(s.special.category)) })).filter((g) => g.items.length);

  return (
    <div className="space-y-8">
      <header>
        <p className="eyebrow">{isToday ? "Today" : formatDateLong(date)}</p>
        <h1 className="font-display text-4xl font-semibold">Specials</h1>
        <p className="mt-1 text-sm text-muted">Every price is copied from the venue&apos;s own menu or a cited listing. Missing prices say so instead of guessing.</p>
      </header>
      <div className="space-y-3">
        <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4" role="tablist" aria-label="Day of week">
          {week.map((w, i) => (
            <Chip key={w.date} role="tab" aria-selected={i === day} active={i === day} onClick={() => setDay(i)}>
              {w.label}
            </Chip>
          ))}
        </div>
        <SearchBox value={query} onChange={setQuery} placeholder="Search drafts, wings, $5…" />
        <FilterChips active={filters} onToggle={toggle} keys={isToday ? ["happy_hour_now", "food", "beer", "open_now", "outdoor", "sports_bar", "nearby"] : ["food", "beer", "outdoor", "sports_bar", "nearby"]} />
      </div>

      <section aria-labelledby="hh-title">
        <SectionHeader id="hh-title" title={`Happy hours${isToday ? "" : ` · ${DAY_NAMES[week[day].weekday]}`}`} eyebrow={`${hhDeals} with deals${hh.length > hhDeals ? ` · ${hh.length - hhDeals} menu only` : ""}`} />
        {hh.length ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{hh.map((h) => <HappyHourCard key={h.happyHour.id} view={h} />)}</div>
        ) : (
          <EmptyState title="No happy hours match" body={isToday ? "Try another day or clear filters." : undefined} />
        )}
      </section>

      {grouped.map((g) => (
        <section key={g.title} aria-label={g.title}>
          <SectionHeader title={g.title} eyebrow={`${g.items.length} deal${g.items.length === 1 ? "" : "s"}`} />
          <Card className="px-4">
            <ul className="divide-y divide-line">{g.items.map((s: SpecialView) => <SpecialRow key={s.special.id} view={s} />)}</ul>
          </Card>
        </section>
      ))}
      {grouped.length === 0 && <EmptyState title="No other specials match this day" />}

      {unscheduled.length > 0 && (
        <section aria-labelledby="unsched">
          <SectionHeader id="unsched" eyebrow="Unconfirmed" title="Deals with no posted days or times" />
          <p className="-mt-2 mb-3 text-sm text-muted">These appear on a venue&apos;s ordering page without a schedule. We never show them as &ldquo;on now&rdquo;. Ask before ordering.</p>
          <Card className="px-4">
            <ul className="divide-y divide-line">{unscheduled.map((s) => <SpecialRow key={s.special.id} view={s} />)}</ul>
          </Card>
        </section>
      )}
    </div>
  );
}
