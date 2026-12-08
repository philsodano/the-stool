"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useTown } from "@/lib/client/data-context";
import { userStore } from "@/lib/client/user-store";
import {
  compareRank,
  eventOccurrences,
  happyHourViews,
  isDeal,
  isOnDay,
  matchesSearch,
  specialViews,
  venueViews,
  weekFrom,
  type AnyStatus,
  type EventOccurrenceView,
  type HappyHourView,
  type SpecialView,
  type VenueView,
} from "@/lib/derive";
import { hoursForDate } from "@/lib/engine/engine";
import { addDays, DAY_NAMES, formatDateLong, formatDateShort, formatDays, formatMinutes, formatRange, weekdayOf } from "@/lib/engine/time";
import type { DealType, Establishment, ISODate } from "@/lib/types";
import { SearchBox } from "@/components/filters";
import { EventRow, Price, PricesNotListed, SpecialRow, VenueCard, VenueTraits, VerifiedCheck } from "@/components/cards";
import { ConfidenceBadge, OpenBadge, TimingBadge } from "@/components/status";
import { SourceNote } from "@/components/source-note";
import { SaveButton } from "@/components/save-button";
import { Badge, ButtonLink, Card, Chip, EmptyState, SectionHeader, cx } from "@/components/ui";

type Tab = "all" | "drinks" | "food" | "events" | "favorites";
const TABS: { key: Tab; label: string }[] = [
  { key: "all", label: "All" },
  { key: "drinks", label: "Drinks" },
  { key: "food", label: "Food" },
  { key: "events", label: "Events" },
  { key: "favorites", label: "Favorites" },
];
const DRINK_TYPES: DealType[] = ["beer", "spirits", "non_alcoholic"];
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function greeting(minutes: number) {
  if (minutes < 5 * 60) return "Still out?";
  if (minutes < 12 * 60) return "Planning tonight?";
  if (minutes < 17 * 60) return "Where to after class?";
  return "Where should we go tonight?";
}

interface VenueItems {
  view: VenueView;
  happyHours: HappyHourView[];
  specials: SpecialView[];
  events: EventOccurrenceView[];
}
type Group = "now" | "later" | "untimed" | "on_day" | "ended";

const NOW = new Set(["active"]);
const LATER = new Set(["starts_soon", "upcoming", "scheduled"]);
const statuses = (v: VenueItems): AnyStatus[] => [
  ...v.happyHours.map((h) => h.status),
  ...v.specials.map((s) => s.status),
  ...v.events.map((e) => e.status ?? ({ timing: "scheduled", occurrence: e.occurrence, confidence: e.event.meta.confidence, live: false } as AnyStatus)),
];
function groupOf(v: VenueItems, isToday: boolean): Group {
  const t = statuses(v).map((s) => s.timing);
  if (!isToday) return t.some((x) => x === "scheduled") ? "on_day" : "ended";
  if (t.some((x) => NOW.has(x))) return "now";
  if (t.some((x) => LATER.has(x))) return "later";
  // Posted for today with no time: only worth showing while the bar is still open.
  if (t.includes("today_time_unposted") && v.view.open.state !== "closed") return "untimed";
  return "ended";
}
const stillOn = (s: AnyStatus) => NOW.has(s.timing) || LATER.has(s.timing) || s.timing === "today_time_unposted";

export function HomeScreen() {
  const { data, now } = useTown();
  const favorites = userStore.useStore((u) => u.favorites);
  const [tab, setTab] = useState<Tab>("all");
  const [query, setQuery] = useState("");
  const week = weekFrom(now);
  const [day, setDay] = useState(0);
  const date = week[day].date;
  const isToday = day === 0;
  const dayName = DAY_NAMES[week[day].weekday];
  const dayLabel = isToday ? "today" : dayName;

  const venues = useMemo(() => venueViews(data, now), [data, now]);
  const byId = useMemo(() => new Map(venues.map((v) => [v.venue.id, v])), [venues]);
  const hhs = useMemo(() => happyHourViews(data, now, date).filter((h) => isOnDay(h.status)), [data, now, date]);
  const specials = useMemo(() => specialViews(data, now, date).filter((s) => isOnDay(s.status)), [data, now, date]);
  const events = useMemo(() => eventOccurrences(data, now, date, date), [data, now, date]);
  const hhLiveCount = happyHourViews(data, now).filter((h) => !h.happyHour.menuOnly && h.status.timing === "active" && h.status.live).length;

  // What each tab counts as "something on".
  const wantsHH = (h: HappyHourView) => (tab === "all" || tab === "favorites" ? true : tab === "drinks" ? !h.happyHour.menuOnly : false);
  const wantsSpecial = (s: SpecialView) =>
    tab === "food" ? isDeal(s) && s.special.dealTypes.includes("food")
    : tab === "drinks" ? !s.special.happyHourId && s.special.dealTypes.some((t) => DRINK_TYPES.includes(t))
    : tab === "events" ? false
    : !s.special.happyHourId;
  const wantsEvents = tab === "all" || tab === "favorites" || tab === "events";
  const inScope = (v: VenueView) => (tab === "favorites" ? favorites.includes(v.venue.id) : true);
  const haystack = (v: VenueItems) =>
    [
      v.view.venue.name,
      ...v.view.venue.atmosphere,
      ...v.happyHours.flatMap((h) => ["happy hour", h.happyHour.title, ...h.items.map((i) => i.title)]),
      ...v.specials.map((s) => `${s.special.title} ${s.special.description ?? ""}`),
      ...v.events.map((e) => `${e.event.title} ${e.event.performer ?? ""} ${e.event.kind}`),
    ].join(" ");

  const all: VenueItems[] = useMemo(() => {
    const map = new Map<string, VenueItems>();
    for (const v of venues) if (inScope(v)) map.set(v.venue.id, { view: v, happyHours: [], specials: [], events: [] });
    for (const h of hhs) if (wantsHH(h)) map.get(h.venue.id)?.happyHours.push(h);
    for (const s of specials) if (wantsSpecial(s)) map.get(s.venue.id)?.specials.push(s);
    if (wantsEvents) for (const e of events) map.get(e.venue.id)?.events.push(e);
    return [...map.values()].filter((v) => matchesSearch(haystack(v), query));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [venues, hhs, specials, events, tab, favorites, query]);

  const withItems = all.filter((v) => v.happyHours.length + v.specials.length + v.events.length > 0);
  const empty = all.filter((v) => v.happyHours.length + v.specials.length + v.events.length === 0);
  const byGroup = (g: Group) => withItems.filter((v) => groupOf(v, isToday) === g).sort((a, b) => compareRank(a.view.venue, b.view.venue));
  const onNow = byGroup("now");
  const later = byGroup("later");
  const untimed = byGroup("untimed");
  const onDay = byGroup("on_day");
  const ended = byGroup("ended");
  const featured = venues.filter((v) => v.venue.featured || v.venue.sponsored);

  // "Next:" lookahead for bars with nothing (or nothing left) on the chosen day.
  const ahead = useMemo(
    () =>
      Array.from({ length: 14 }, (_, k) => {
        const d = addDays(date, k + 1);
        return { date: d, hhs: happyHourViews(data, now, d).filter((h) => isOnDay(h.status)), specials: specialViews(data, now, d).filter((s) => isOnDay(s.status)) };
      }),
    [data, now, date],
  );
  const aheadEvents = useMemo(() => eventOccurrences(data, now, addDays(date, 1), addDays(date, 30)), [data, now, date]);
  const whenLabel = (d: ISODate, start: number | null) =>
    `${d === addDays(now.date, 1) ? "tomorrow" : formatDateShort(d)}${start != null ? ` ${formatMinutes(start)}` : ""}`;
  const unconf = (m: { confidence: string }) => (m.confidence === "confirmed" ? "" : " (unconfirmed)");

  function nextFor(v: VenueView): string {
    const ev = wantsEvents ? aheadEvents.find((x) => x.venue.id === v.venue.id) : undefined;
    if (tab !== "events") {
      for (const d of ahead) {
        if (ev && ev.occurrence.date <= d.date) break;
        const h = d.hhs.find((x) => x.venue.id === v.venue.id && wantsHH(x));
        if (h) return `Next: ${h.happyHour.menuOnly ? "Happy hour menu" : h.happyHour.title}, ${whenLabel(d.date, h.status.occurrence?.start ?? null)}${unconf(h.happyHour.meta)}`;
        const sp = d.specials.filter((x) => x.venue.id === v.venue.id && wantsSpecial(x)).sort((a, b) => (a.status.occurrence?.start ?? 0) - (b.status.occurrence?.start ?? 0))[0];
        if (sp) return `Next: ${sp.special.title}, ${whenLabel(d.date, sp.status.occurrence?.start ?? null)}${unconf(sp.special.meta)}`;
      }
    }
    if (ev) return `Next: ${ev.event.title}, ${whenLabel(ev.occurrence.date, ev.occurrence.start)}${unconf(ev.event.meta)}`;
    const undated = data.specials.filter((x) => x.establishmentId === v.venue.id && x.schedule.kind === "unscheduled").length;
    if (undated && tab !== "events") return `${plural(undated, "special")} posted, days not posted. See the bar →`;
    return tab === "events" ? "No upcoming events posted." : `No upcoming ${tab === "food" ? "food deals" : tab === "drinks" ? "drink deals" : "deals"} posted.`;
  }

  const somethingCount = onNow.length + later.length + untimed.length + onDay.length;
  const what = tab === "events" ? "events" : tab === "food" ? "food deals" : tab === "drinks" ? "drink deals" : "deals or events";

  return (
    <div className="space-y-6">
      <section aria-labelledby="hero-title" className="pt-2">
        <p className="eyebrow">{isToday ? `${DAY_NAMES[now.weekday]} · ${formatMinutes(now.minutes)} in ${data.town.name}` : `${formatDateLong(date)} · ${data.town.name}`}</p>
        <h1 id="hero-title" className="font-display mt-1 text-4xl leading-[1.05] font-semibold sm:text-5xl">{isToday ? greeting(now.minutes) : `What's on ${dayName}?`}</h1>
        <p className="mt-2 text-muted">
          {isToday
            ? hhLiveCount > 0
              ? `${plural(hhLiveCount, "happy hour")} on right now.`
              : `${venues.filter((v) => v.open.state === "open").length} of ${venues.length} spots open right now.`
            : `${plural(somethingCount, "bar")} with ${what} on ${dayName}.`}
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
              className={cx("h-10 rounded-xl px-1 text-[13px] leading-tight font-semibold transition-colors", tab === t.key ? "bg-brand text-brand-ink" : "text-ink hover:bg-surface-2")}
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

      {tab === "favorites" && favorites.length === 0 ? (
        <EmptyState title="No favorite spots yet" body="Tap the heart on any bar to keep it here with what it has on each day." action={<ButtonLink href="/explore" variant="secondary">Browse bars</ButtonLink>} />
      ) : (
        <div className="space-y-8">
          {isToday ? (
            <>
              <Group title="On now" venues={onNow} tab={tab} date={date} isToday />
              <Group title={now.minutes >= 17 * 60 ? "Later tonight" : "Later today"} venues={later} tab={tab} date={date} isToday />
              <Group title="Also today · times not posted" venues={untimed} tab={tab} date={date} isToday />
              {onNow.length + later.length + untimed.length === 0 && (
                <EmptyState title={query ? "No matches" : `Nothing else on ${tab === "events" ? "tonight" : "today"}`} body={query ? "Try another word." : "Here's when each spot's next one is."} />
              )}
            </>
          ) : (
            <>
              <Group title={`On ${dayName}`} venues={onDay} tab={tab} date={date} isToday={false} />
              {onDay.length === 0 && <EmptyState title={query ? "No matches" : `No ${what} posted for ${dayName}`} body={query ? "Try another word." : "Here's when each spot's next one is."} />}
            </>
          )}

          {ended.length > 0 && <EndedLine venues={ended} isToday={isToday} dayName={dayName} nextFor={nextFor} />}
          <QuietList venues={empty.map((v) => v.view).sort((a, b) => compareRank(a.venue, b.venue))} nextFor={nextFor} date={date} title={`Nothing posted for ${dayLabel === "today" ? (tab === "events" ? "tonight" : "today") : dayName}`} />

          {tab === "all" && isToday && featured.length > 0 && !query && (
            <div>
              <SectionHeader eyebrow="Editor's picks" title="Featured spots" />
              <p className="-mt-2 mb-3 text-xs text-muted">Picks are editorial and unpaid. Paid placements are always labeled &ldquo;Sponsored&rdquo;.</p>
              <div className="grid gap-3 sm:grid-cols-2">{featured.map((v) => <VenueCard key={v.venue.id} view={v} />)}</div>
            </div>
          )}
        </div>
      )}

      <section className="rounded-[var(--radius-card)] bg-brand p-5 text-brand-ink">
        <p className="font-display text-lg font-semibold">Run a bar in {data.town.name}?</p>
        <p className="mt-1 text-sm text-brand-ink/80">Claim your listing free and post specials from your phone.</p>
        <ButtonLink href="/business" variant="gold" size="sm" className="mt-3">Claim your bar</ButtonLink>
      </section>
    </div>
  );
}

function Group({ title, venues, tab, date, isToday }: { title: string; venues: VenueItems[]; tab: Tab; date: ISODate; isToday: boolean }) {
  if (!venues.length) return null;
  return (
    <section className="space-y-3">
      <SectionHeader title={title} eyebrow={plural(venues.length, "spot")} />
      {venues.map((v) => <VenueItemsCard key={v.view.venue.id} items={v} tab={tab} date={date} isToday={isToday} />)}
    </section>
  );
}

/** Today: open/closed now. Other days: that day's hours. */
export function DayStatus({ venue, view, date, isToday }: { venue: Establishment; view: VenueView; date: ISODate; isToday: boolean }) {
  if (isToday) return (<><OpenBadge status={view.open} /><span className="text-xs text-muted">{view.open.label}</span></>);
  const h = hoursForDate(venue, date);
  const day = DAY_NAMES[weekdayOf(date)];
  if (h.kind === "closed") return <Badge tone="muted">Closed {day}</Badge>;
  if (h.kind === "unknown") return <Badge tone="muted">{day} hours not posted</Badge>;
  const first = h.intervals[0], last = h.intervals[h.intervals.length - 1];
  return <span className="text-xs text-muted">{day} {formatMinutes(first.start)} – {formatMinutes(last.end % 1440)}</span>;
}

function VenueItemsCard({ items, tab, date, isToday }: { items: VenueItems; tab: Tab; date: ISODate; isToday: boolean }) {
  const { view, happyHours, specials, events } = items;
  const { venue } = view;
  // Today, items that are over collapse into one line so the card shows what's still ahead.
  const keep = <T extends { status?: AnyStatus }>(x: T) => !isToday || !x.status || stillOn(x.status);
  const liveHH = happyHours.filter(keep);
  const liveSp = specials.filter(keep);
  const liveEv = events.filter(keep);
  const over = [
    ...happyHours.filter((x) => !keep(x)).map((h) => (h.happyHour.menuOnly ? "Happy hour menu" : h.happyHour.title)),
    ...specials.filter((x) => !keep(x)).map((s) => s.special.title),
    ...events.filter((x) => !keep(x)).map((e) => e.event.title),
  ];
  const limit = tab === "all" || tab === "favorites" ? 4 : 6;
  const shown = liveSp.slice(0, limit);
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link href={`/bars/${venue.slug}`} className="font-display text-xl leading-tight font-semibold hover:underline">{venue.name}</Link>
          {venue.verifiedBusiness && <VerifiedCheck className="ml-1 inline-block align-[-2px]" />}
          <div className="mt-1 flex flex-wrap items-center gap-1.5"><DayStatus venue={venue} view={view} date={date} isToday={isToday} /></div>
          <VenueTraits venue={venue} className="mt-2" />
        </div>
        <SaveButton list="favorites" id={venue.id} establishmentId={venue.id} label={venue.name} />
      </div>

      {liveEv.length > 0 && (
        <ul className="mt-2 divide-y divide-line rounded-xl border border-line px-3">
          {liveEv.map((e) => <EventRow key={`${e.event.id}-${e.occurrence.date}`} view={e} showVenue={false} />)}
        </ul>
      )}

      {liveHH.map((h) => <HappyHourBlock key={h.happyHour.id} view={h} />)}

      {shown.length > 0 && <ul className="mt-1 divide-y divide-line">{shown.map((s) => <SpecialRow key={s.special.id} view={s} showVenue={false} />)}</ul>}
      {liveSp.length > shown.length && (
        <Link href={`/bars/${venue.slug}`} className="mt-1 block text-sm font-semibold text-accent">+{plural(liveSp.length - shown.length, "more deal")} →</Link>
      )}
      {over.length > 0 && <p className="mt-2 text-xs text-muted">Ended earlier: {over.join(", ")}</p>}
    </Card>
  );
}

function HappyHourBlock({ view: h }: { view: HappyHourView }) {
  const { venue } = h;
  const live = h.status.timing === "active" && h.status.live && !h.happyHour.menuOnly;
  return (
    <div className={cx("mt-3 rounded-xl border p-3", live ? "border-gold/60 bg-gold/5" : "border-line")}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm">
          <span className="font-semibold">{h.happyHour.menuOnly ? "Happy hour menu" : h.happyHour.title}</span>
          <span className="text-muted"> · {formatDays(h.happyHour.schedule.days)} {formatRange(h.happyHour.schedule.start, h.happyHour.schedule.end, true)}</span>
        </p>
        {h.happyHour.menuOnly ? <Badge tone="neutral">Menu prices</Badge> : <TimingBadge status={h.status} kind="happy_hour" />}
      </div>
      {h.happyHour.meta.confidence !== "confirmed" && (
        <div className="mt-2 flex flex-wrap items-start gap-2 rounded-lg bg-warn/10 px-2.5 py-1.5 text-xs text-warn">
          <ConfidenceBadge confidence={h.happyHour.meta.confidence} />
          {h.happyHour.meta.note && <span>{h.happyHour.meta.note}</span>}
        </div>
      )}
      {h.happyHour.menuOnly && <p className="mt-1 text-xs text-muted">The menu doesn&apos;t say which prices are discounted.</p>}
      {h.items.length > 0 ? (
        <ul className="mt-2 space-y-1">
          {h.items.slice(0, 5).map((i) => (
            <li key={i.id} className="flex items-baseline justify-between gap-3 text-sm">
              <span>{i.title}{i.meta.confidence !== "confirmed" && <span className="ml-1 text-xs text-warn">(unconfirmed)</span>}</span>
              <Price price={i.price} priceText={i.priceText} />
            </li>
          ))}
          {h.items.length > 5 && <li className="text-xs"><Link href={`/bars/${venue.slug}`} className="text-accent underline">+{plural(h.items.length - 5, "more item")}</Link></li>}
        </ul>
      ) : (
        <PricesNotListed meta={h.happyHour.meta} className="mt-1" />
      )}
      <SourceNote className="mt-2" meta={h.happyHour.meta} report={{ establishmentId: venue.id, targetType: "happy_hour", targetId: h.happyHour.id, label: `${h.happyHour.title} at ${venue.name}` }} />
    </div>
  );
}

function EndedLine({ venues, isToday, dayName, nextFor }: { venues: VenueItems[]; isToday: boolean; dayName: string; nextFor: (v: VenueView) => string }) {
  const [open, setOpen] = useState(false);
  const label = isToday ? "Ended earlier today" : `Closed ${dayName}`;
  return (
    <div>
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center justify-between rounded-xl border border-dashed border-line px-4 py-3 text-left text-sm hover:bg-surface-2">
        <span>
          <span className="font-semibold">{label}</span>
          <span className="text-muted"> · {venues.map((v) => v.view.venue.name).join(", ")}</span>
        </span>
        <span aria-hidden className="text-muted">{open ? "▴" : "▾"}</span>
      </button>
      {open && (
        <Card className="mt-2 divide-y divide-line">
          {venues.map((v) => (
            <Link key={v.view.venue.id} href={`/bars/${v.view.venue.slug}`} className="block px-4 py-3 hover:bg-surface-2">
              <span className="font-semibold">{v.view.venue.name}</span>
              <span className="block text-sm text-muted">
                {[...v.happyHours.map((h) => (h.happyHour.menuOnly ? "Happy hour menu" : h.happyHour.title)), ...v.specials.map((s) => s.special.title), ...v.events.map((e) => e.event.title)].join(", ")}
              </span>
              <span className="block text-sm">{nextFor(v.view)}</span>
            </Link>
          ))}
        </Card>
      )}
    </div>
  );
}

function QuietList({ venues, nextFor, title, date }: { venues: VenueView[]; nextFor: (v: VenueView) => string; title: string; date: ISODate }) {
  const { now } = useTown();
  if (!venues.length) return null;
  const isToday = date === now.date;
  return (
    <div>
      <p className="mb-2 text-sm font-semibold text-muted">{title}</p>
      <Card className="divide-y divide-line">
        {venues.map((v) => {
          const next = nextFor(v);
          return (
            <Link key={v.venue.id} href={`/bars/${v.venue.slug}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-surface-2">
              <span className="min-w-0">
                <span className="font-semibold">{v.venue.name}</span>
                <span className={cx("block text-sm", next.startsWith("Next") ? "text-ink" : "text-muted")}>{next}</span>
              </span>
              <span className="flex shrink-0 flex-col items-end gap-1"><DayStatus venue={v.venue} view={v} date={date} isToday={isToday} /></span>
            </Link>
          );
        })}
      </Card>
    </div>
  );
}
