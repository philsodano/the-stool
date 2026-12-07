/**
 * The Stool specials engine.
 *
 * Pure functions that answer "is this open / on / coming up" for any establishment,
 * happy hour, special or event, at any moment, in the town's own timezone.
 *
 * Invariants (covered by tests):
 *  - Overnight windows (close <= open) belong to the service day they START on.
 *  - Schedule exceptions (holiday closures, temporary hours) override weekly hours.
 *  - Anything past validUntil, or a one-time item on a past date, is "expired" and never "active".
 *  - An item is only "live" (shown as happening now) if its timing is active AND its data is confirmed.
 */
import type {
  Confidence,
  Establishment,
  ISODate,
  Schedule,
  ScheduleException,
  TimeWindow,
} from "@/lib/types";
import { addDays, formatMinutes, toMinutes, weekOfMonth, weekdayOf, type ZonedNow } from "./time";

/** A concrete interval on a service date. `end` may exceed 1440 for overnight. */
export interface Interval {
  start: number;
  end: number;
  label?: string;
}

export type DayHours =
  | { kind: "open"; intervals: Interval[]; exception?: ScheduleException }
  | { kind: "closed"; exception?: ScheduleException }
  | { kind: "unknown" };

const toInterval = (w: Pick<TimeWindow, "open" | "close" | "label">): Interval => {
  const start = toMinutes(w.open);
  let end = toMinutes(w.close);
  if (end <= start) end += 1440; // overnight
  return { start, end, label: w.label };
};

export function exceptionFor(est: Establishment, date: ISODate): ScheduleException | undefined {
  const wd = weekdayOf(date);
  // The most specific (shortest) matching exception wins.
  return est.exceptions
    .filter((x) => x.startDate <= date && date <= x.endDate && (!x.days || x.days.includes(wd)))
    .sort((a, b) => a.endDate.localeCompare(b.endDate) || b.startDate.localeCompare(a.startDate))
    .at(0);
}

/** Hours for a given service date, after applying exceptions. */
export function hoursForDate(est: Establishment, date: ISODate): DayHours {
  if (est.status === "closed") return { kind: "closed" };
  const exc = exceptionFor(est, date);
  if (exc) {
    if (exc.type === "closed") return { kind: "closed", exception: exc };
    return { kind: "open", intervals: (exc.windows ?? []).map(toInterval), exception: exc };
  }
  if (est.status === "temporarily_closed") return { kind: "closed" };
  const wd = weekdayOf(date);
  if (est.hours.unknownDays?.includes(wd)) return { kind: "unknown" };
  const windows = est.hours.windows.filter((w) => w.day === wd);
  if (windows.length === 0) {
    // If the establishment publishes hours for some days but not this one, it is closed that day.
    return est.hours.windows.length ? { kind: "closed" } : { kind: "unknown" };
  }
  return { kind: "open", intervals: windows.map(toInterval).sort((a, b) => a.start - b.start) };
}

export type OpenState = "open" | "closed" | "unknown";

export interface OpenStatus {
  state: OpenState;
  /** Short human label: "Open until 1 AM", "Opens 4 PM", "Closed today", "Hours not posted". */
  label: string;
  closesAt?: number;
  opensAt?: number;
  closesSoon?: boolean;
  exception?: ScheduleException;
  confidence: Confidence;
}

/** Find which interval (today's or last night's overnight) contains `now`. */
function activeInterval(est: Establishment, now: ZonedNow): { interval: Interval; date: ISODate } | null {
  const today = hoursForDate(est, now.date);
  if (today.kind === "open") {
    const hit = today.intervals.find((i) => i.start <= now.minutes && now.minutes < i.end);
    if (hit) return { interval: hit, date: now.date };
  }
  const yDate = addDays(now.date, -1);
  const yesterday = hoursForDate(est, yDate);
  if (yesterday.kind === "open") {
    const hit = yesterday.intervals.find((i) => i.end > 1440 && now.minutes < i.end - 1440);
    if (hit) return { interval: { ...hit, start: hit.start - 1440, end: hit.end - 1440 }, date: yDate };
  }
  return null;
}

export function openStatus(est: Establishment, now: ZonedNow): OpenStatus {
  const confidence = est.hours.meta.confidence;
  const active = activeInterval(est, now);
  const today = hoursForDate(est, now.date);
  const exception = today.kind !== "unknown" ? today.exception : undefined;
  if (active) {
    // Merge back-to-back intervals (e.g. brunch then dinner with no gap) for the "until" label.
    let closesAt = active.interval.end;
    if (today.kind === "open" && active.date === now.date) {
      for (const i of today.intervals) if (i.start === closesAt) closesAt = i.end;
    }
    const minsLeft = closesAt - now.minutes;
    return {
      state: "open",
      label: `Open until ${formatMinutes(closesAt)}`,
      closesAt,
      closesSoon: minsLeft <= 60,
      exception,
      confidence,
    };
  }
  if (today.kind === "unknown") return { state: "unknown", label: "Hours not posted", confidence };
  if (today.kind === "closed") {
    return { state: "closed", label: exception ? exception.label : "Closed today", exception, confidence };
  }
  const next = today.intervals.find((i) => i.start > now.minutes);
  if (next) return { state: "closed", label: `Opens ${formatMinutes(next.start)}`, opensAt: next.start, exception, confidence };
  return { state: "closed", label: "Closed for the night", exception, confidence };
}

// ---------------------------------------------------------------------------
// Scheduled items (happy hours, specials, events)
// ---------------------------------------------------------------------------

export interface Occurrence {
  date: ISODate;
  /** null when the source does not publish a time. */
  start: number | null;
  end: number | null;
  allDay: boolean;
  untilClose: boolean;
}

/** Does `schedule` occur on service date `date`? Returns the concrete times if so. */
export function occurrenceOn(schedule: Schedule, date: ISODate, est?: Establishment): Occurrence | null {
  if (schedule.kind === "unscheduled") return null;
  if (schedule.kind === "one_time") {
    if (schedule.date !== date) return null;
  } else {
    if (!schedule.days.includes(weekdayOf(date))) return null;
    if (schedule.weeksOfMonth && !schedule.weeksOfMonth.includes(weekOfMonth(date))) return null;
  }
  const allDay = schedule.kind === "recurring" && !!schedule.allDay;
  const start = schedule.start ? toMinutes(schedule.start) : null;
  let end = schedule.end ? toMinutes(schedule.end) : null;
  let untilClose = false;
  if (start !== null && end !== null && end <= start) end += 1440;
  if (start !== null && end === null && est) {
    // "Until close": use the establishment interval that contains the start time.
    const hours = hoursForDate(est, date);
    if (hours.kind === "open") {
      const containing = hours.intervals.find((i) => i.start <= start && start < i.end);
      if (containing) {
        end = containing.end;
        untilClose = true;
      }
    }
  }
  if (allDay && est) {
    const hours = hoursForDate(est, date);
    if (hours.kind === "open" && hours.intervals.length) {
      return {
        date,
        start: hours.intervals[0].start,
        end: hours.intervals.at(-1)!.end,
        allDay: true,
        untilClose: false,
      };
    }
  }
  return { date, start, end, allDay, untilClose };
}

export type Timing =
  /** Happening right now. */
  | "active"
  /** Starts within the "soon" window (default 60 min). */
  | "starts_soon"
  /** Later today. */
  | "upcoming"
  /** Already finished today. */
  | "ended"
  /** Runs today but the source gives no time. */
  | "today_time_unposted"
  /** Doesn't run today. */
  | "not_today"
  /** Past its end date / one-time date. */
  | "expired"
  /** Would run, but the establishment is closed (holiday, temporary closure). */
  | "unavailable"
  /** No days or times published at all. */
  | "unscheduled";

export interface ItemStatus {
  timing: Timing;
  occurrence: Occurrence | null;
  /** Minutes until start (starts_soon/upcoming) or until end (active). */
  minutesAway?: number;
  confidence: Confidence;
  /** True only when timing is active AND confidence is confirmed. Drives "... Now" badges. */
  live: boolean;
}

export interface Validity {
  validFrom?: ISODate | null;
  validUntil?: ISODate | null;
}

export const SOON_MINUTES = 60;

export function itemStatus(
  schedule: Schedule,
  est: Establishment,
  now: ZonedNow,
  confidence: Confidence,
  validity: Validity = {},
): ItemStatus {
  const base = { confidence, live: false } as const;
  if (validity.validUntil && now.date > validity.validUntil) return { ...base, timing: "expired", occurrence: null };
  if (schedule.kind === "one_time" && schedule.date < now.date) {
    // A one-time item that started yesterday may still be running past midnight.
    const y = occurrenceOn(schedule, addDays(now.date, -1), est);
    if (!(y && y.end !== null && y.end > 1440 && now.minutes < y.end - 1440)) {
      return { ...base, timing: "expired", occurrence: null };
    }
  }
  if (schedule.kind === "unscheduled") return { ...base, timing: "unscheduled", occurrence: null };
  if (validity.validFrom && now.date < validity.validFrom) return { ...base, timing: "not_today", occurrence: null };

  // 1) Overnight carry-over from yesterday (e.g. Sun 10 PM – 1 AM, checked Mon 12:30 AM).
  const yDate = addDays(now.date, -1);
  const yOcc = occurrenceOn(schedule, yDate, est);
  if (yOcc && yOcc.start !== null && yOcc.end !== null && yOcc.end > 1440 && now.minutes < yOcc.end - 1440) {
    if (hoursForDate(est, yDate).kind === "closed") return { ...base, timing: "unavailable", occurrence: yOcc };
    return {
      timing: "active",
      occurrence: yOcc,
      minutesAway: yOcc.end - 1440 - now.minutes,
      confidence,
      live: confidence === "confirmed",
    };
  }

  // 2) Today.
  const occ = occurrenceOn(schedule, now.date, est);
  if (!occ) return { ...base, timing: "not_today", occurrence: null };
  const hours = hoursForDate(est, now.date);
  if (hours.kind === "closed") return { ...base, timing: "unavailable", occurrence: occ };
  if (occ.start === null) return { ...base, timing: "today_time_unposted", occurrence: occ };

  const end = occ.end ?? null;
  if (now.minutes < occ.start) {
    const away = occ.start - now.minutes;
    return { ...base, timing: away <= SOON_MINUTES ? "starts_soon" : "upcoming", occurrence: occ, minutesAway: away };
  }
  if (end === null) {
    // Start known, end unknown and not resolvable to a close time: treat as active for 2h max, but never confirmed-live.
    const assumedActive = now.minutes - occ.start < 120;
    return {
      timing: assumedActive ? "active" : "ended",
      occurrence: occ,
      confidence: assumedActive ? "unconfirmed" : confidence,
      live: false,
    };
  }
  if (now.minutes < end) {
    return { timing: "active", occurrence: occ, minutesAway: end - now.minutes, confidence, live: confidence === "confirmed" };
  }
  return { ...base, timing: "ended", occurrence: occ };
}

/**
 * Status of an item for a chosen day of the week explorer. For today it is the live
 * status; for any other date it is either "scheduled" or "not on this day".
 */
export function itemStatusForDate(
  schedule: Schedule,
  est: Establishment,
  date: ISODate,
  now: ZonedNow,
  confidence: Confidence,
  validity: Validity = {},
): ItemStatus | { timing: "scheduled" | "not_on_day" | "expired" | "unavailable"; occurrence: Occurrence | null; confidence: Confidence; live: false } {
  if (date === now.date) return itemStatus(schedule, est, now, confidence, validity);
  if (validity.validUntil && date > validity.validUntil) return { timing: "expired", occurrence: null, confidence, live: false };
  if (validity.validFrom && date < validity.validFrom) return { timing: "not_on_day", occurrence: null, confidence, live: false };
  if (date < now.date) {
    // The explorer only goes forward; past dates map to next week's same weekday upstream.
    return { timing: "not_on_day", occurrence: null, confidence, live: false };
  }
  const occ = occurrenceOn(schedule, date, est);
  if (!occ) return { timing: "not_on_day", occurrence: null, confidence, live: false };
  if (hoursForDate(est, date).kind === "closed") return { timing: "unavailable", occurrence: occ, confidence, live: false };
  return { timing: "scheduled", occurrence: occ, confidence, live: false };
}

/** All occurrences of a schedule between two dates inclusive. */
export function occurrencesBetween(schedule: Schedule, from: ISODate, to: ISODate, est?: Establishment): Occurrence[] {
  const out: Occurrence[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const o = occurrenceOn(schedule, d, est);
    if (o && !(est && hoursForDate(est, d).kind === "closed")) out.push(o);
  }
  return out;
}

/** Sort key so "happening now" floats to the top, then soonest. */
export function timingRank(t: Timing | "scheduled" | "not_on_day"): number {
  return (
    {
      active: 0,
      starts_soon: 1,
      upcoming: 2,
      today_time_unposted: 3,
      scheduled: 3,
      ended: 5,
      unavailable: 6,
      not_today: 7,
      not_on_day: 7,
      unscheduled: 8,
      expired: 9,
    } as const
  )[t];
}
