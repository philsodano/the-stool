/**
 * Core domain model for The Stool.
 *
 * These types mirror the Postgres schema in supabase/migrations. Every fact that can go
 * stale (hours, specials, events) carries a VerificationMeta so the UI can show where it
 * came from, when it was last checked, and whether it is confirmed.
 */

/** 0 = Sunday ... 6 = Saturday (matches JS Date#getDay and Postgres extract(dow)). */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/** "HH:MM" in 24h local time of the town. "24:00" is not used; use "00:00" with overnight logic. */
export type ClockTime = string;

/** ISO calendar date "YYYY-MM-DD" in the town's timezone. */
export type ISODate = string;

export type Confidence =
  /** Matches an official/primary source checked on verifiedAt. */
  | "confirmed"
  /** Only a secondary or undated source, or a detail (time, price) is missing. */
  | "unconfirmed"
  /** Two sources disagree. The record holds the most recent official value and a note. */
  | "conflicting";

export type SourceKind =
  | "business_submission"
  | "official_site"
  | "official_menu"
  | "official_social"
  | "listing" // Google, OpenTable, Toast, Yelp etc.
  | "directory" // tourism / downtown directories
  | "news";

/** Source priority from the product spec: lower number wins when sources disagree. */
export const SOURCE_PRIORITY: Record<SourceKind, number> = {
  business_submission: 1,
  official_site: 2,
  official_menu: 3,
  official_social: 4,
  listing: 5,
  directory: 6,
  news: 7,
};

export interface DataSource {
  id: string;
  kind: SourceKind;
  label: string;
  url: string;
  /** When The Stool's researcher read the page (ISO date). */
  checkedAt: ISODate;
  /** Publication date of the source itself, if it shows one. */
  publishedAt?: ISODate | null;
  /** If the page was read from a cached copy, the date of that copy. */
  snapshotAt?: ISODate | null;
}

export interface VerificationMeta {
  sourceIds: string[];
  verifiedAt: ISODate;
  confidence: Confidence;
  note?: string;
}

export interface College {
  id: string;
  slug: string;
  name: string;
  shortName: string;
}

export interface CollegeTown {
  id: string;
  slug: string;
  name: string;
  state: string;
  timezone: string; // IANA, e.g. "America/New_York"
  universityId: string;
  center: { lat: number; lng: number };
  /** [[south, west], [north, east]] */
  bounds: [[number, number], [number, number]];
  /** The streets/areas this town's directory covers, e.g. "Main Street". */
  coverageArea: string;
  status: "live" | "coming_soon" | "draft";
  tagline?: string;
}

export interface TimeWindow {
  day: Weekday;
  open: ClockTime;
  /** If close <= open the window runs past midnight into the next day. */
  close: ClockTime;
  label?: string; // "Brunch", "Dinner", "Bar"
}

export interface HoursSet {
  windows: TimeWindow[];
  /** Days with no published hours (distinct from "closed"). */
  unknownDays?: Weekday[];
  meta: VerificationMeta;
}

export interface ScheduleException {
  id: string;
  /** Inclusive range of service dates. */
  startDate: ISODate;
  endDate: ISODate;
  /** Limit the exception to specific weekdays inside the range. */
  days?: Weekday[];
  type: "closed" | "modified_hours";
  windows?: Omit<TimeWindow, "day">[];
  label: string;
  meta: VerificationMeta;
}

export type Tri = boolean | null; // null = unknown

export interface Establishment {
  id: string;
  townId: string;
  slug: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  phone: string | null;
  website: string | null;
  socials: { instagram?: string; facebook?: string; x?: string };
  description: string;
  atmosphere: string[];
  categories: ("bar" | "restaurant" | "sports_bar" | "pub" | "steakhouse" | "brewpub" | "wine_bar")[];
  features: {
    outdoorSeating: Tri;
    sportsBar: Tri;
    liveMusic: Tri;
    coverCharge: Tri;
  };
  entryPolicy: { text: string | null; meta: VerificationMeta };
  hours: HoursSet;
  kitchenHours: HoursSet | null;
  exceptions: ScheduleException[];
  announcements: Announcement[];
  status: "active" | "temporarily_closed" | "closed";
  /** True only after an owner/manager passed The Stool's ownership verification. */
  verifiedBusiness: boolean;
  logoUrl: string | null;
  photos: { url: string; alt: string; credit: string }[];
  lastVerifiedAt: ISODate;
  sourceIds: string[];
  /** Paid placement. Always labeled "Sponsored" and never changes organic ranking. */
  sponsored: boolean;
  /** Editorial pick by The Stool (unpaid). */
  featured: boolean;
  /** Editorial default order (1 = listed first). Admin-set, unpaid; null sorts after ranked venues. */
  rank: number | null;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  postedAt: ISODate;
  expiresAt?: ISODate | null;
  meta: VerificationMeta;
}

export type DealType = "food" | "beer" | "spirits" | "non_alcoholic";

export type SpecialCategory =
  | "happy_hour"
  | "daily"
  | "late_night"
  | "brunch"
  | "seasonal"
  | "game_day"
  | "one_time"
  | "food";

export type Schedule =
  | {
      kind: "recurring";
      days: Weekday[];
      /** null start = time not published ("all day" only if allDay is true). */
      start: ClockTime | null;
      /** null end with a start = runs until close. */
      end: ClockTime | null;
      allDay?: boolean;
      /** e.g. [2,4] = 2nd and 4th occurrence of that weekday in the month. */
      weeksOfMonth?: number[];
    }
  | { kind: "one_time"; date: ISODate; start: ClockTime | null; end: ClockTime | null }
  | { kind: "unscheduled" };

export interface HappyHour {
  id: string;
  establishmentId: string;
  title: string;
  schedule: Extract<Schedule, { kind: "recurring" }>;
  notes?: string;
  /** A menu served during happy hour whose discounts aren't stated. Shown as a menu, never counted as a deal. */
  menuOnly?: boolean;
  meta: VerificationMeta;
}

export interface Special {
  id: string;
  establishmentId: string;
  happyHourId?: string;
  title: string;
  description?: string;
  category: SpecialCategory;
  dealTypes: DealType[];
  /** Exact price in USD when published. */
  price: number | null;
  /** Verbatim price wording when it isn't a single number, e.g. "½ price", "$1 off". */
  priceText: string | null;
  restrictions: string | null;
  schedule: Schedule;
  validFrom?: ISODate | null;
  validUntil?: ISODate | null;
  meta: VerificationMeta;
}

export type EventKind =
  | "live_band"
  | "dj"
  | "acoustic"
  | "open_mic"
  | "karaoke"
  | "trivia"
  | "bingo"
  | "game_day"
  | "themed"
  | "special";

export interface StoolEvent {
  id: string;
  establishmentId: string;
  title: string;
  kind: EventKind;
  performer: string | null;
  description: string | null;
  schedule: Exclude<Schedule, { kind: "unscheduled" }>;
  coverCharge: number | null;
  coverText: string | null;
  ageRestriction: string | null;
  imageUrl: string | null;
  meta: VerificationMeta;
}

export interface TownDataset {
  town: CollegeTown;
  college: College;
  establishments: Establishment[];
  happyHours: HappyHour[];
  specials: Special[];
  events: StoolEvent[];
  sources: DataSource[];
  /** Candidates researched but not listed, with the reason. Shown in admin. */
  researchLog: ResearchLogEntry[];
}

export interface ResearchLogEntry {
  name: string;
  address: string | null;
  decision: "listed" | "excluded_closed" | "excluded_no_alcohol_confirmed" | "pending_verification" | "out_of_coverage";
  reason: string;
  sourceIds: string[];
  checkedAt: ISODate;
}

export type Role = "user" | "business" | "admin";
