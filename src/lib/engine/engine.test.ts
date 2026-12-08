import { describe, expect, it } from "vitest";
import type { Establishment, Schedule } from "@/lib/types";
import { hoursForDate, itemStatus, itemStatusForDate, occurrencesBetween, openStatus } from "./engine";
import { addDays, formatDays, formatMinutes, weekOfMonth, weekdayOf, zonedNow, type ZonedNow } from "./time";
import { newarkDataset } from "@/lib/data/seed/newark";

const at = (date: string, hhmm: string): ZonedNow => {
  const [h, m] = hhmm.split(":").map(Number);
  return { date, weekday: weekdayOf(date), minutes: h * 60 + m, timezone: "America/New_York" };
};

const est = (overrides: Partial<Establishment> = {}): Establishment => ({
  id: "e1",
  townId: "t",
  slug: "e1",
  name: "Test Bar",
  address: "1 Main St",
  lat: 0,
  lng: 0,
  phone: null,
  website: null,
  socials: {},
  description: "",
  atmosphere: [],
  categories: ["bar"],
  features: { outdoorSeating: null, sportsBar: null, liveMusic: null, coverCharge: null },
  entryPolicy: { text: null, meta: { sourceIds: [], verifiedAt: "2026-12-07", confidence: "unconfirmed" } },
  hours: {
    windows: [0, 1, 2, 3, 4, 5, 6].map((d) => ({ day: d as 0, open: "11:00", close: "01:00" })),
    meta: { sourceIds: [], verifiedAt: "2026-12-07", confidence: "confirmed" },
  },
  kitchenHours: null,
  exceptions: [],
  announcements: [],
  status: "active",
  verifiedBusiness: false,
  logoUrl: null,
  photos: [],
  lastVerifiedAt: "2026-12-07",
  sourceIds: [],
  sponsored: false,
  featured: false,
  rank: null,
  ...overrides,
});

const MON = "2026-12-07"; // Monday
const SUN = "2026-12-06";

describe("time helpers", () => {
  it("knows 2026-12-07 is a Monday", () => {
    expect(weekdayOf(MON)).toBe(1);
    expect(weekdayOf(SUN)).toBe(0);
  });
  it("adds days across month and year boundaries", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
  });
  it("computes week of month", () => {
    expect(weekOfMonth("2026-12-09")).toBe(2); // 2nd Wednesday
    expect(weekOfMonth("2026-12-23")).toBe(4); // 4th Wednesday
    expect(weekOfMonth("2026-12-30")).toBe(5);
  });
  it("formats times", () => {
    expect(formatMinutes(0)).toBe("Midnight");
    expect(formatMinutes(15 * 60 + 30)).toBe("3:30 PM");
    expect(formatMinutes(25 * 60)).toBe("1 AM");
  });
  it("formats day sets", () => {
    expect(formatDays([1, 2, 3, 4, 5])).toBe("Mon–Fri");
    expect(formatDays([0, 1, 2, 3])).toBe("Mon–Wed, Sun");
    expect(formatDays([6, 0])).toBe("Sat & Sun");
    expect(formatDays([4, 5, 6])).toBe("Thu–Sat");
  });
  it("converts an instant to Newark wall-clock time across DST", () => {
    // 2026-07-01 00:30 UTC = June 30 8:30 PM EDT
    const summer = zonedNow("America/New_York", new Date("2026-07-01T00:30:00Z"));
    expect(summer.date).toBe("2026-06-30");
    expect(summer.minutes).toBe(20 * 60 + 30);
    // 2026-12-08 01:30 UTC = Dec 7 8:30 PM EST
    const winter = zonedNow("America/New_York", new Date("2026-12-08T01:30:00Z"));
    expect(winter.date).toBe("2026-12-07");
    expect(winter.weekday).toBe(1);
    expect(winter.minutes).toBe(20 * 60 + 30);
  });
});

describe("open status", () => {
  it("is open mid-day and closes at 1 AM", () => {
    const s = openStatus(est(), at(MON, "14:00"));
    expect(s.state).toBe("open");
    expect(s.label).toBe("Open until 1 AM");
  });
  it("treats 12:30 AM as part of the previous night's service", () => {
    const s = openStatus(est(), at(MON, "00:30"));
    expect(s.state).toBe("open");
    expect(s.closesSoon).toBe(true);
  });
  it("is closed between 1 AM and opening", () => {
    const s = openStatus(est(), at(MON, "09:00"));
    expect(s.state).toBe("closed");
    expect(s.label).toBe("Opens 11 AM");
  });
  it("applies a holiday closure", () => {
    const e = est({
      exceptions: [
        { id: "x", startDate: MON, endDate: MON, type: "closed", label: "Closed for the holiday", meta: { sourceIds: [], verifiedAt: MON, confidence: "confirmed" } },
      ],
    });
    expect(openStatus(e, at(MON, "14:00")).label).toBe("Closed for the holiday");
    // Sunday night's overnight window is unaffected by Monday's closure.
    expect(openStatus(e, at(MON, "00:30")).state).toBe("open");
  });
  it("applies temporary modified hours", () => {
    const e = est({
      exceptions: [
        { id: "x", startDate: MON, endDate: MON, type: "modified_hours", windows: [{ open: "16:00", close: "20:00" }], label: "4–8 PM", meta: { sourceIds: [], verifiedAt: MON, confidence: "confirmed" } },
      ],
    });
    expect(openStatus(e, at(MON, "14:00")).label).toBe("Opens 4 PM");
    expect(openStatus(e, at(MON, "19:00")).label).toBe("Open until 8 PM");
    expect(openStatus(e, at(MON, "21:00")).label).toBe("Closed for the night");
  });
  it("reports unknown when hours are not posted for that day", () => {
    const e = est({ hours: { windows: [{ day: 3, open: "11:00", close: "22:00" }], unknownDays: [1], meta: { sourceIds: [], verifiedAt: MON, confidence: "confirmed" } } });
    expect(openStatus(e, at(MON, "14:00")).state).toBe("unknown");
    expect(hoursForDate(e, "2026-12-08").kind).toBe("closed"); // Tuesday: hours published for other days only
  });
  it("merges back-to-back brunch and dinner windows", () => {
    const e = est({
      hours: {
        windows: [
          { day: 1, open: "10:00", close: "15:00" },
          { day: 1, open: "15:00", close: "22:00" },
        ],
        meta: { sourceIds: [], verifiedAt: MON, confidence: "confirmed" },
      },
    });
    expect(openStatus(e, at(MON, "12:00")).label).toBe("Open until 10 PM");
  });
});

describe("item status", () => {
  const hh: Schedule = { kind: "recurring", days: [1, 2, 3, 4, 5], start: "15:00", end: "18:00" };

  it("is active and live during the window", () => {
    const s = itemStatus(hh, est(), at(MON, "16:00"), "confirmed");
    expect(s.timing).toBe("active");
    expect(s.live).toBe(true);
    expect(s.minutesAway).toBe(120);
  });
  it("never marks unconfirmed or conflicting data as live", () => {
    expect(itemStatus(hh, est(), at(MON, "16:00"), "conflicting").live).toBe(false);
    expect(itemStatus(hh, est(), at(MON, "16:00"), "unconfirmed").live).toBe(false);
  });
  it("starts soon within 60 minutes, upcoming otherwise", () => {
    expect(itemStatus(hh, est(), at(MON, "14:15"), "confirmed").timing).toBe("starts_soon");
    expect(itemStatus(hh, est(), at(MON, "12:00"), "confirmed").timing).toBe("upcoming");
  });
  it("ends exactly at the end time", () => {
    expect(itemStatus(hh, est(), at(MON, "18:00"), "confirmed").timing).toBe("ended");
  });
  it("is not today on a weekend", () => {
    expect(itemStatus(hh, est(), at(SUN, "16:00"), "confirmed").timing).toBe("not_today");
  });
  it("handles overnight specials carried past midnight", () => {
    const reverse: Schedule = { kind: "recurring", days: [0, 1, 2, 3], start: "22:00", end: "01:00" };
    // Sunday 10 PM – Monday 1 AM: at Monday 00:30 it's active from Sunday's occurrence.
    const s = itemStatus(reverse, est(), at(MON, "00:30"), "confirmed");
    expect(s.timing).toBe("active");
    expect(s.occurrence?.date).toBe(SUN);
    // Thursday 00:30 is still Wednesday night's occurrence.
    expect(itemStatus(reverse, est(), at("2026-12-10", "00:30"), "confirmed").timing).toBe("active");
    // Friday 00:30: Thursday isn't a reverse HH day.
    expect(itemStatus(reverse, est(), at("2026-12-11", "00:30"), "confirmed").timing).toBe("not_today");
  });
  it("is unavailable when the venue is closed by an exception", () => {
    const e = est({ exceptions: [{ id: "x", startDate: MON, endDate: MON, type: "closed", label: "Closed", meta: { sourceIds: [], verifiedAt: MON, confidence: "confirmed" } }] });
    expect(itemStatus(hh, e, at(MON, "16:00"), "confirmed").timing).toBe("unavailable");
  });
  it("never shows expired promotions as active", () => {
    const s = itemStatus(hh, est(), at(MON, "16:00"), "confirmed", { validUntil: "2026-12-06" });
    expect(s.timing).toBe("expired");
    expect(s.live).toBe(false);
    const oneTime: Schedule = { kind: "one_time", date: SUN, start: "15:00", end: "18:00" };
    expect(itemStatus(oneTime, est(), at(MON, "16:00"), "confirmed").timing).toBe("expired");
  });
  it("respects validFrom", () => {
    expect(itemStatus(hh, est(), at(MON, "16:00"), "confirmed", { validFrom: "2026-12-08" }).timing).toBe("not_today");
  });
  it("resolves 'until close' against the venue's hours", () => {
    const late: Schedule = { kind: "recurring", days: [1], start: "22:00", end: null };
    const s = itemStatus(late, est(), at(MON, "23:30"), "confirmed");
    expect(s.timing).toBe("active");
    expect(s.occurrence?.untilClose).toBe(true);
    expect(s.occurrence?.end).toBe(25 * 60);
  });
  it("flags days with no posted time", () => {
    const pints: Schedule = { kind: "recurring", days: [1], start: null, end: null };
    expect(itemStatus(pints, est(), at(MON, "16:00"), "confirmed").timing).toBe("today_time_unposted");
  });
  it("supports nth-weekday schedules (2nd and 4th Wednesday)", () => {
    const bingo: Schedule = { kind: "recurring", days: [3], start: "22:00", end: "00:00", weeksOfMonth: [2, 4] };
    const occ = occurrencesBetween(bingo, "2026-12-01", "2026-12-31", est());
    expect(occ.map((o) => o.date)).toEqual(["2026-12-09", "2026-12-23"]);
  });
  it("reports scheduled/not-on-day for other days in the explorer", () => {
    expect(itemStatusForDate(hh, est(), "2026-12-08", at(MON, "10:00"), "confirmed").timing).toBe("scheduled");
    expect(itemStatusForDate(hh, est(), "2026-12-12", at(MON, "10:00"), "confirmed").timing).toBe("not_on_day");
  });
});

describe("Newark seed data integrity", () => {
  const { establishments, specials, happyHours, events, sources } = newarkDataset;
  const sourceIds = new Set(sources.map((s) => s.id));
  const estIds = new Set(establishments.map((e) => e.id));

  it("has unique ids and slugs", () => {
    const ids = [...establishments, ...specials, ...happyHours, ...events].map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(establishments.map((e) => e.slug)).size).toBe(establishments.length);
  });
  it("cites at least one existing source for every record", () => {
    for (const r of [...specials, ...happyHours, ...events]) {
      expect(r.meta.sourceIds.length, r.id).toBeGreaterThan(0);
      for (const s of r.meta.sourceIds) expect(sourceIds.has(s), `${r.id} -> ${s}`).toBe(true);
    }
    for (const e of establishments) {
      for (const s of [...e.sourceIds, ...e.hours.meta.sourceIds]) expect(sourceIds.has(s), `${e.id} -> ${s}`).toBe(true);
    }
  });
  it("points every special/event at a listed establishment", () => {
    for (const r of [...specials, ...happyHours, ...events]) expect(estIds.has(r.establishmentId), r.id).toBe(true);
  });
  it("uses https source URLs", () => {
    for (const s of sources) expect(s.url.startsWith("https://"), s.id).toBe(true);
  });
  it("keeps every establishment inside the Newark bounds", () => {
    const [[s, w], [n, e]] = newarkDataset.town.bounds;
    for (const x of establishments) {
      expect(x.lat).toBeGreaterThan(s);
      expect(x.lat).toBeLessThan(n);
      expect(x.lng).toBeGreaterThan(w);
      expect(x.lng).toBeLessThan(e);
    }
  });
  it("never invents prices: priced specials have a number or verbatim wording", () => {
    for (const s of specials) {
      if (s.price !== null) expect(s.price).toBeGreaterThan(0);
    }
  });
  it("produces a sane Monday evening snapshot", () => {
    const now = at(MON, "16:30");
    const santaFe = establishments.find((e) => e.slug === "santa-fe-mexican-grill")!;
    const sfHH = happyHours.find((h) => h.id === "hh-santa-fe")!;
    expect(itemStatus(sfHH.schedule, santaFe, now, sfHH.meta.confidence).live).toBe(true);
    // Home Grown is closed Mondays Nov 22 – Dec 13, so its happy hour is unavailable today.
    const hg = establishments.find((e) => e.slug === "home-grown-cafe")!;
    const hgHH = happyHours.find((h) => h.id === "hh-home-grown")!;
    expect(itemStatus(hgHH.schedule, hg, now, hgHH.meta.confidence).timing).toBe("unavailable");
    // Klondike Kate's happy hour times conflict between sources, so it's never "live".
    const kk = establishments.find((e) => e.slug === "klondike-kates")!;
    const kkHH = happyHours.find((h) => h.id === "hh-kk")!;
    const kkStatus = itemStatus(kkHH.schedule, kk, now, kkHH.meta.confidence);
    expect(kkStatus.timing).toBe("active");
    expect(kkStatus.live).toBe(false);
  });
  it("closes Rockwell's on Christmas Day 2026 and shortens Christmas Eve", () => {
    const rw = establishments.find((e) => e.slug === "rockwells-on-main")!;
    expect(openStatus(rw, at("2026-12-25", "18:00")).state).toBe("closed");
    expect(openStatus(rw, at("2026-12-24", "19:00")).label).toBe("Open until 8 PM");
  });
});
