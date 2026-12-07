import type { ClockTime, ISODate, Weekday } from "@/lib/types";

export const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;
export const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

/** A moment expressed in a town's local wall-clock terms. */
export interface ZonedNow {
  date: ISODate;
  weekday: Weekday;
  /** Minutes since local midnight, 0..1439. */
  minutes: number;
  timezone: string;
}

export function toMinutes(t: ClockTime): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(t);
  if (!m) throw new Error(`Invalid clock time: ${t}`);
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) throw new Error(`Invalid clock time: ${t}`);
  return h * 60 + min;
}

/** Wall-clock time in `timezone` for the instant `at` (DST-safe via Intl). */
export function zonedNow(timezone: string, at: Date = new Date()): ZonedNow {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    weekday: "short",
  }).formatToParts(at);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const date = `${get("year")}-${get("month")}-${get("day")}`;
  const hour = Number(get("hour")) % 24;
  const minute = Number(get("minute"));
  const weekday = DAY_SHORT.indexOf(get("weekday") as (typeof DAY_SHORT)[number]) as Weekday;
  return { date, weekday, minutes: hour * 60 + minute, timezone };
}

/** Pure calendar arithmetic on ISO dates (no timezone involved). */
export function addDays(date: ISODate, days: number): ISODate {
  const [y, m, d] = date.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function weekdayOf(date: ISODate): Weekday {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay() as Weekday;
}

/** 1-based occurrence of this weekday within its month (e.g. 2nd Wednesday -> 2). */
export function weekOfMonth(date: ISODate): number {
  return Math.ceil(Number(date.slice(8, 10)) / 7);
}

export function daysBetween(a: ISODate, b: ISODate): number {
  const toUTC = (s: ISODate) => {
    const [y, m, d] = s.split("-").map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((toUTC(b) - toUTC(a)) / 86_400_000);
}

/** Format minutes-since-midnight (may exceed 1440 for overnight) as "3:30 PM". */
export function formatMinutes(mins: number): string {
  const m = ((mins % 1440) + 1440) % 1440;
  if (m === 0) return "Midnight";
  if (m === 720) return "Noon";
  const h24 = Math.floor(m / 60);
  const mm = m % 60;
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const suffix = h24 < 12 ? "AM" : "PM";
  return mm === 0 ? `${h12} ${suffix}` : `${h12}:${String(mm).padStart(2, "0")} ${suffix}`;
}

export function formatClock(t: ClockTime): string {
  return formatMinutes(toMinutes(t));
}

export function formatRange(start: ClockTime | null, end: ClockTime | null, untilClose = false): string {
  if (!start) return "Times not posted";
  if (!end) return untilClose ? `${formatClock(start)} – close` : `From ${formatClock(start)}`;
  return `${formatClock(start)} – ${formatClock(end)}`;
}

export function formatDateLong(date: ISODate): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

export function formatDateShort(date: ISODate): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

export function formatDays(days: readonly Weekday[]): string {
  const sorted = [...days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)); // Monday-first
  if (sorted.length === 7) return "Daily";
  const key = sorted.join(",");
  if (key === "1,2,3,4,5") return "Mon–Fri";
  if (key === "6,0") return "Sat & Sun";
  // Collapse consecutive Monday-first runs.
  const order = sorted.map((d) => (d + 6) % 7);
  const runs: number[][] = [];
  for (const o of order) {
    const last = runs.at(-1);
    if (last && o === last.at(-1)! + 1) last.push(o);
    else runs.push([o]);
  }
  const name = (o: number) => DAY_SHORT[(o + 1) % 7];
  return runs.map((r) => (r.length >= 3 ? `${name(r[0])}–${name(r.at(-1)!)}` : r.map(name).join(", "))).join(", ");
}
