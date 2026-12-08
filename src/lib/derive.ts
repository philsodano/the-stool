/**
 * View-model builders: turn a TownDataset + a moment into the lists screens render.
 * Pure and framework-free so the API routes, server pages and client screens share them.
 */
import type { DealType, Establishment, EventKind, HappyHour, ISODate, Special, StoolEvent, TownDataset, Weekday } from "@/lib/types";
import {
  itemStatus,
  itemStatusForDate,
  occurrenceOn,
  openStatus,
  timingRank,
  type ItemStatus,
  type Occurrence,
  type OpenStatus,
} from "@/lib/engine/engine";
import { addDays, daysBetween, weekdayOf, type ZonedNow } from "@/lib/engine/time";

export type AnyStatus = ItemStatus | ReturnType<typeof itemStatusForDate>;

export interface SpecialView {
  special: Special;
  venue: Establishment;
  happyHour: HappyHour | undefined;
  status: AnyStatus;
}

export interface HappyHourView {
  happyHour: HappyHour;
  venue: Establishment;
  status: AnyStatus;
  items: Special[];
}

export interface EventOccurrenceView {
  event: StoolEvent;
  venue: Establishment;
  occurrence: Occurrence;
  /** Only set for today's occurrences. */
  status?: ItemStatus;
}

export interface VenueView {
  venue: Establishment;
  open: OpenStatus;
  happyHourNow: HappyHourView | null;
  happyHourSoon: HappyHourView | null;
  /** Happy hour active per schedule but data unconfirmed/conflicting. */
  happyHourMaybe: HappyHourView | null;
  liveMusicTonight: boolean;
  eventsTonight: EventOccurrenceView[];
  specialsToday: number;
  distanceMiles: number | null;
}

const venueMap = (d: TownDataset) => new Map(d.establishments.map((e) => [e.id, e]));

/** Status for a date: live status if it's today, scheduled/not-on-day otherwise. */
export function statusFor(schedule: Special["schedule"], venue: Establishment, date: ISODate, now: ZonedNow, s: { meta: { confidence: Special["meta"]["confidence"] }; validFrom?: ISODate | null; validUntil?: ISODate | null }): AnyStatus {
  return itemStatusForDate(schedule, venue, date, now, s.meta.confidence, { validFrom: s.validFrom, validUntil: s.validUntil });
}

export function happyHourViews(d: TownDataset, now: ZonedNow, date: ISODate = now.date): HappyHourView[] {
  const venues = venueMap(d);
  return d.happyHours
    .map((hh) => {
      const venue = venues.get(hh.establishmentId);
      if (!venue) return null;
      return {
        happyHour: hh,
        venue,
        status: statusFor(hh.schedule, venue, date, now, hh),
        items: d.specials.filter((s) => s.happyHourId === hh.id),
      };
    })
    .filter((x): x is HappyHourView => !!x)
    .sort((a, b) => timingRank(a.status.timing) - timingRank(b.status.timing) || (a.status.occurrence?.start ?? 9999) - (b.status.occurrence?.start ?? 9999));
}

export function specialViews(d: TownDataset, now: ZonedNow, date: ISODate = now.date): SpecialView[] {
  const venues = venueMap(d);
  const hhs = new Map(d.happyHours.map((h) => [h.id, h]));
  return d.specials
    .map((special) => {
      const venue = venues.get(special.establishmentId);
      if (!venue) return null;
      return { special, venue, happyHour: special.happyHourId ? hhs.get(special.happyHourId) : undefined, status: statusFor(special.schedule, venue, date, now, special) };
    })
    .filter((x): x is SpecialView => !!x);
}

export const isOnDay = (s: AnyStatus) => !["not_today", "not_on_day", "expired", "unscheduled"].includes(s.timing);

/** Occurrences of events between two dates (inclusive), sorted by date then time. */
export function eventOccurrences(d: TownDataset, now: ZonedNow, from: ISODate, to: ISODate): EventOccurrenceView[] {
  const venues = venueMap(d);
  const out: EventOccurrenceView[] = [];
  for (const event of d.events) {
    const venue = venues.get(event.establishmentId);
    if (!venue) continue;
    for (let day = from; day <= to; day = addDays(day, 1)) {
      const occ = occurrenceOn(event.schedule, day, venue);
      if (!occ) continue;
      const status = day === now.date ? itemStatus(event.schedule, venue, now, event.meta.confidence) : undefined;
      if (status && (status.timing === "unavailable" || status.timing === "expired")) continue;
      out.push({ event, venue, occurrence: occ, status });
    }
  }
  return out.sort((a, b) => a.occurrence.date.localeCompare(b.occurrence.date) || (a.occurrence.start ?? 9999) - (b.occurrence.start ?? 9999));
}

export const LIVE_MUSIC_KINDS: EventKind[] = ["live_band", "dj", "acoustic", "open_mic"];

export function haversineMiles(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 3958.8;
  const toRad = (x: number) => (x * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function venueViews(d: TownDataset, now: ZonedNow, userLocation?: { lat: number; lng: number } | null): VenueView[] {
  const hh = happyHourViews(d, now);
  const tonight = eventOccurrences(d, now, now.date, now.date);
  const specials = specialViews(d, now);
  return [...d.establishments].sort(compareRank).map((venue) => {
    const mine = hh.filter((h) => h.venue.id === venue.id);
    const live = mine.find((h) => h.status.timing === "active" && h.status.live) ?? null;
    const maybe = live ? null : (mine.find((h) => h.status.timing === "active") ?? null);
    const soon = mine.find((h) => h.status.timing === "starts_soon") ?? null;
    const evs = tonight.filter((e) => e.venue.id === venue.id);
    return {
      venue,
      open: openStatus(venue, now),
      happyHourNow: live,
      happyHourMaybe: maybe,
      happyHourSoon: soon,
      liveMusicTonight: evs.some((e) => LIVE_MUSIC_KINDS.includes(e.event.kind)),
      eventsTonight: evs,
      specialsToday: specials.filter((s) => s.venue.id === venue.id && isOnDay(s.status)).length,
      distanceMiles: userLocation ? haversineMiles(userLocation, venue) : null,
    };
  });
}

/** The top-ranked bars always open every Home segment, even with nothing posted (shown as "nothing posted"). */
export const PINNED_RANK_MAX = 4;
export const isPinned = (e: Pick<Establishment, "rank">) => e.rank !== null && e.rank <= PINNED_RANK_MAX;

/** Default listing order: editorial rank (1 first), unranked after, then name. Never affected by payment. */
export function compareRank(a: Pick<Establishment, "rank" | "name">, b: Pick<Establishment, "rank" | "name">): number {
  return (a.rank ?? Number.MAX_SAFE_INTEGER) - (b.rank ?? Number.MAX_SAFE_INTEGER) || a.name.localeCompare(b.name);
}

// ---------------------------------------------------------------------------
// Filters (homepage, specials, explore)
// ---------------------------------------------------------------------------
export type FilterKey =
  | "open_now"
  | "happy_hour_now"
  | "food"
  | "beer"
  | "live_music"
  | "outdoor"
  | "sports_bar"
  | "no_cover"
  | "nearby";

export const FILTERS: { key: FilterKey; label: string }[] = [
  { key: "open_now", label: "Open now" },
  { key: "happy_hour_now", label: "Happy hour now" },
  { key: "food", label: "Food deals" },
  { key: "beer", label: "Beer specials" },
  { key: "live_music", label: "Live music" },
  { key: "outdoor", label: "Outdoor seating" },
  { key: "sports_bar", label: "Sports bars" },
  { key: "no_cover", label: "No cover" },
  { key: "nearby", label: "Within ½ mile" },
];

const DEAL_FILTERS: Partial<Record<FilterKey, DealType[]>> = {
  food: ["food"],
  beer: ["beer"],
};

export function venueMatches(v: VenueView, filters: Set<FilterKey>, specials: SpecialView[], query = ""): boolean {
  const q = query.trim().toLowerCase();
  if (q) {
    const hay = [v.venue.name, v.venue.description, v.venue.address, ...v.venue.atmosphere].join(" ").toLowerCase();
    const specialHit = specials.some((s) => s.venue.id === v.venue.id && s.special.title.toLowerCase().includes(q));
    if (!hay.includes(q) && !specialHit) return false;
  }
  for (const f of filters) {
    if (f === "open_now" && v.open.state !== "open") return false;
    if (f === "happy_hour_now" && !(v.happyHourNow || v.happyHourMaybe)) return false;
    if (f === "live_music" && !(v.liveMusicTonight || v.venue.features.liveMusic)) return false;
    if (f === "outdoor" && v.venue.features.outdoorSeating !== true) return false;
    if (f === "sports_bar" && v.venue.features.sportsBar !== true) return false;
    // "No cover" only matches venues we KNOW don't charge one.
    if (f === "no_cover" && v.venue.features.coverCharge !== false) return false;
    if (f === "nearby" && !(v.distanceMiles !== null && v.distanceMiles <= 0.5)) return false;
    const deal = DEAL_FILTERS[f];
    if (deal && !specials.some((s) => s.venue.id === v.venue.id && isOnDay(s.status) && s.special.dealTypes.some((t) => deal.includes(t)))) return false;
  }
  return true;
}

export function specialMatches(s: SpecialView, filters: Set<FilterKey>, venue: VenueView | undefined, query = ""): boolean {
  const q = query.trim().toLowerCase();
  if (q && ![s.special.title, s.special.description ?? "", s.venue.name].join(" ").toLowerCase().includes(q)) return false;
  const deals = (["food", "beer"] as FilterKey[]).filter((f) => filters.has(f));
  if (deals.length && !deals.some((f) => s.special.dealTypes.some((t) => DEAL_FILTERS[f]!.includes(t)))) return false;
  if (filters.has("happy_hour_now") && s.status.timing !== "active") return false;
  if (venue) {
    const venueOnly = new Set([...filters].filter((f) => !["food", "beer", "happy_hour_now"].includes(f)));
    if (!venueMatches(venue, venueOnly, [], "")) return false;
  }
  return true;
}

/** The 7 explorer days starting today. */
export function weekFrom(now: ZonedNow): { date: ISODate; weekday: Weekday; label: string }[] {
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(now.date, i);
    const wd = weekdayOf(date);
    return { date, weekday: wd, label: i === 0 ? "Today" : i === 1 ? "Tomorrow" : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][wd] };
  });
}

/** Weekend window used by the Events tab: the coming Fri–Sun (or the rest of it if we're in it). */
export function weekendRange(now: ZonedNow): { from: ISODate; to: ISODate } {
  const wd = now.weekday;
  if (wd === 5 || wd === 6 || wd === 0) {
    const toSunday = wd === 0 ? 0 : 7 - wd;
    return { from: now.date, to: addDays(now.date, toSunday) };
  }
  const toFriday = 5 - wd;
  return { from: addDays(now.date, toFriday), to: addDays(now.date, toFriday + 2) };
}

export function staleness(verifiedAt: ISODate, today: ISODate): { days: number; level: "fresh" | "aging" | "stale" } {
  const days = daysBetween(verifiedAt, today);
  return { days, level: days <= 14 ? "fresh" : days <= 45 ? "aging" : "stale" };
}
