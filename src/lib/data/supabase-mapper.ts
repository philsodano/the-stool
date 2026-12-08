/**
 * Maps Postgres rows (as returned by PostgREST / Supabase JS) to the app's domain types.
 * Kept free of network code so it can be unit-tested against real rows from PGlite.
 */
import type {
  Announcement,
  CollegeTown,
  College,
  Confidence,
  DataSource,
  Establishment,
  HappyHour,
  Schedule,
  ScheduleException,
  Special,
  StoolEvent,
  TimeWindow,
  TownDataset,
  Weekday,
} from "@/lib/types";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

const hhmm = (t: string | null | undefined): string | null => (t ? String(t).slice(0, 5) : null);
const days = (d: unknown): Weekday[] => (Array.isArray(d) ? d.map((x) => Number(x) as Weekday) : []);
const num = (v: unknown): number | null => (v === null || v === undefined ? null : Number(v));
const date = (v: unknown): string | null => {
  if (!v) return null;
  // PostgREST returns "YYYY-MM-DD"; node-postgres-style drivers return Date objects.
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  return String(v).slice(0, 10);
};

const metaOf = (r: Row, confidenceCol = "confidence", noteCol = "confidence_note") => ({
  sourceIds: (r.source_ids ?? []).map(String),
  verifiedAt: date(r.verified_at) ?? "1970-01-01",
  confidence: (r[confidenceCol] ?? "unconfirmed") as Confidence,
  ...(r[noteCol] ? { note: String(r[noteCol]) } : {}),
});

export function mapSchedule(r: Row): Schedule {
  if (r.schedule_kind === "one_time") return { kind: "one_time", date: date(r.one_time_date)!, start: hhmm(r.start_time), end: hhmm(r.end_time) };
  if (r.schedule_kind === "unscheduled") return { kind: "unscheduled" };
  return {
    kind: "recurring",
    days: days(r.days),
    start: hhmm(r.start_time),
    end: hhmm(r.end_time),
    ...(r.all_day ? { allDay: true } : {}),
    ...(r.weeks_of_month?.length ? { weeksOfMonth: r.weeks_of_month.map(Number) } : {}),
  };
}

export interface RawTownRows {
  town: Row;
  university: Row | null;
  establishments: Row[];
  hours: Row[];
  exceptions: Row[];
  announcements: Row[];
  establishmentSources: Row[];
  happyHours: Row[];
  specials: Row[];
  events: Row[];
  sources: Row[];
}

export function mapTownRows(raw: RawTownRows): TownDataset {
  const t = raw.town;
  const town: CollegeTown = {
    id: t.id,
    slug: t.slug,
    name: t.name,
    state: t.state,
    timezone: t.timezone,
    universityId: t.university_id ?? "",
    center: { lat: Number(t.center_lat), lng: Number(t.center_lng) },
    bounds: [
      [Number(t.bounds_south), Number(t.bounds_west)],
      [Number(t.bounds_north), Number(t.bounds_east)],
    ],
    coverageArea: t.coverage_area,
    status: t.status,
    tagline: t.tagline ?? undefined,
  };
  const college: College = raw.university
    ? { id: raw.university.id, slug: raw.university.slug, name: raw.university.name, shortName: raw.university.short_name }
    : { id: "", slug: "", name: "", shortName: "" };

  const byEst = <T extends Row>(rows: T[]) => {
    const m = new Map<string, T[]>();
    for (const r of rows) m.set(r.establishment_id, [...(m.get(r.establishment_id) ?? []), r]);
    return m;
  };
  const hours = byEst(raw.hours);
  const exceptions = byEst(raw.exceptions);
  const announcements = byEst(raw.announcements);
  const estSources = byEst(raw.establishmentSources);

  const establishments: Establishment[] = raw.establishments.map((e) => {
    const venueHours = (hours.get(e.id) ?? []).filter((h) => (h.kind ?? "venue") === "venue");
    const kitchen = (hours.get(e.id) ?? []).filter((h) => h.kind === "kitchen");
    const toWindow = (h: Row): TimeWindow => ({ day: Number(h.day_of_week) as Weekday, open: hhmm(h.opens)!, close: hhmm(h.closes)!, ...(h.label ? { label: h.label } : {}) });
    const sourceIds = (estSources.get(e.id) ?? []).map((s) => String(s.source_id));
    const hoursMeta = {
      sourceIds,
      verifiedAt: date(e.last_verified_at)!,
      confidence: e.hours_confidence as Confidence,
      ...(e.hours_note ? { note: e.hours_note } : {}),
    };
    return {
      id: e.id,
      townId: e.town_id,
      slug: e.slug,
      name: e.name,
      address: e.address,
      lat: Number(e.lat),
      lng: Number(e.lng),
      phone: e.phone,
      website: e.website,
      socials: {
        ...(e.instagram_url ? { instagram: e.instagram_url } : {}),
        ...(e.facebook_url ? { facebook: e.facebook_url } : {}),
        ...(e.x_url ? { x: e.x_url } : {}),
      },
      description: e.description ?? "",
      atmosphere: e.atmosphere ?? [],
      categories: e.categories ?? [],
      features: { outdoorSeating: e.outdoor_seating, sportsBar: e.sports_bar, liveMusic: e.live_music, coverCharge: e.cover_charge },
      entryPolicy: { text: e.entry_policy, meta: { ...hoursMeta, confidence: e.entry_policy_confidence as Confidence, note: undefined } },
      hours: { windows: venueHours.map(toWindow), unknownDays: days(e.hours_unknown_days), meta: hoursMeta },
      kitchenHours: kitchen.length ? { windows: kitchen.map(toWindow), meta: hoursMeta } : null,
      exceptions: (exceptions.get(e.id) ?? []).map(
        (x): ScheduleException => ({
          id: x.id,
          startDate: date(x.start_date)!,
          endDate: date(x.end_date)!,
          ...(x.days ? { days: days(x.days) } : {}),
          type: x.type,
          ...(x.windows ? { windows: (typeof x.windows === "string" ? JSON.parse(x.windows) : x.windows) as ScheduleException["windows"] } : {}),
          label: x.label,
          meta: metaOf(x, "confidence", "note"),
        }),
      ),
      announcements: (announcements.get(e.id) ?? [])
        .filter((a) => (a.moderation ?? "published") === "published")
        .map(
          (a): Announcement => ({
            id: a.id,
            title: a.title,
            body: a.body,
            postedAt: date(a.posted_at)!,
            expiresAt: date(a.expires_at),
            meta: metaOf(a, "confidence", "note"),
          }),
        ),
      status: e.status,
      verifiedBusiness: !!e.verified_business,
      logoUrl: e.logo_url,
      photos: [],
      lastVerifiedAt: date(e.last_verified_at)!,
      sourceIds,
      sponsored: false, // derived from active placements, never from the row itself
      featured: !!e.featured,
      rank: e.rank == null ? null : Number(e.rank),
    };
  });

  const happyHours: HappyHour[] = raw.happyHours.map((h) => ({
    id: h.id,
    establishmentId: h.establishment_id,
    title: h.title,
    schedule: { kind: "recurring", days: days(h.days), start: hhmm(h.start_time), end: hhmm(h.end_time) },
    ...(h.notes ? { notes: h.notes } : {}),
    ...(h.menu_only ? { menuOnly: true } : {}),
    meta: metaOf(h),
  }));

  const specials: Special[] = raw.specials.map((s) => ({
    id: s.id,
    establishmentId: s.establishment_id,
    ...(s.happy_hour_id ? { happyHourId: s.happy_hour_id } : {}),
    title: s.title,
    ...(s.description ? { description: s.description } : {}),
    category: s.category,
    dealTypes: s.deal_types ?? [],
    price: num(s.price),
    priceText: s.price_text,
    restrictions: s.restrictions,
    schedule: mapSchedule(s),
    validFrom: date(s.valid_from),
    validUntil: date(s.valid_until),
    meta: metaOf(s),
  }));

  const events: StoolEvent[] = raw.events.map((v) => ({
    id: v.id,
    establishmentId: v.establishment_id,
    title: v.title,
    kind: v.kind,
    performer: v.performer,
    description: v.description,
    schedule: mapSchedule(v) as StoolEvent["schedule"],
    coverCharge: num(v.cover_charge),
    coverText: v.cover_text,
    ageRestriction: v.age_restriction,
    imageUrl: v.image_path,
    meta: metaOf(v),
  }));

  const sources: DataSource[] = raw.sources.map((s) => ({
    id: String(s.id),
    kind: s.kind,
    label: s.label,
    url: s.url,
    checkedAt: date(s.checked_at)!,
    publishedAt: date(s.published_at),
    snapshotAt: date(s.snapshot_at),
  }));

  return { town, college, establishments, happyHours, specials, events, sources, researchLog: [] };
}
