/**
 * Demo-mode overlay: business/admin edits made without a backend are stored in the browser
 * and layered over the published dataset, so the whole publish -> consumer loop is testable
 * end-to-end without credentials. With Supabase configured these same edits go to the DB.
 */
import type {
  Announcement,
  CollegeTown,
  Establishment,
  HappyHour,
  ISODate,
  ScheduleException,
  Special,
  StoolEvent,
  TimeWindow,
  TownDataset,
} from "@/lib/types";

export interface DemoReport {
  id: string;
  establishmentId: string | null;
  targetType: "establishment" | "hours" | "happy_hour" | "special" | "event" | "other";
  targetId: string | null;
  targetLabel: string;
  reason: string;
  details: string;
  status: "open" | "resolved" | "dismissed";
  createdAt: string;
  resolutionNote?: string;
}

export interface DemoClaim {
  id: string;
  establishmentId: string;
  businessName: string;
  contactName: string;
  contactEmail: string;
  role: "owner" | "manager" | "staff";
  licenseNumber: string;
  evidence: string;
  status: "submitted" | "approved" | "rejected";
  createdAt: string;
  reviewerNote?: string;
}

export interface DemoPlacement {
  id: string;
  townId: string;
  kind: "featured" | "sponsored_listing" | "promoted_event";
  establishmentId: string;
  paid: boolean;
  startsAt: ISODate;
  endsAt: ISODate;
}

export interface AuditEntry {
  id: string;
  at: string;
  actor: string;
  action: string;
  target: string;
  detail?: string;
}

export type ProfilePatch = Partial<Pick<Establishment, "description" | "phone" | "website" | "atmosphere">> & { entryPolicy?: string | null };

export function applyProfilePatch(e: Establishment, patch: ProfilePatch, today: ISODate): Establishment {
  return {
    ...e,
    ...(patch.description !== undefined ? { description: patch.description } : {}),
    ...(patch.phone !== undefined ? { phone: patch.phone } : {}),
    ...(patch.website !== undefined ? { website: patch.website } : {}),
    ...(patch.atmosphere !== undefined ? { atmosphere: patch.atmosphere } : {}),
    ...(patch.entryPolicy !== undefined
      ? { entryPolicy: { text: patch.entryPolicy, meta: { sourceIds: [], verifiedAt: today, confidence: "confirmed" as const, note: "Posted by the verified business." } } }
      : {}),
  };
}

export interface Overlay {
  profiles: Record<string, ProfilePatch>;
  specials: Special[];
  happyHours: HappyHour[];
  events: StoolEvent[];
  deleted: string[];
  exceptions: { establishmentId: string; exception: ScheduleException }[];
  announcements: { establishmentId: string; announcement: Announcement }[];
  hours: Record<string, TimeWindow[]>;
  establishments: Establishment[];
  verified: string[];
  featured: Record<string, boolean>;
  ranks: Record<string, number | null>;
  towns: CollegeTown[];
  placements: DemoPlacement[];
  reports: DemoReport[];
  claims: DemoClaim[];
  /** Establishments this browser's demo "business user" manages (after an approved claim). */
  memberships: string[];
  tiersActive: Record<string, boolean>;
  audit: AuditEntry[];
  analytics: Record<string, Record<string, number>>; // estId -> event -> count
}

export const EMPTY_OVERLAY: Overlay = {
  profiles: {},
  specials: [],
  happyHours: [],
  events: [],
  deleted: [],
  exceptions: [],
  announcements: [],
  hours: {},
  establishments: [],
  verified: [],
  featured: {},
  ranks: {},
  towns: [],
  placements: [],
  reports: [],
  claims: [],
  memberships: [],
  tiersActive: {},
  audit: [],
  analytics: {},
};

const upsert = <T extends { id: string }>(base: T[], extra: T[]) => {
  const map = new Map(base.map((x) => [x.id, x]));
  for (const x of extra) map.set(x.id, x);
  return [...map.values()];
};

export function applyOverlay(d: TownDataset, o: Overlay, today: ISODate): TownDataset {
  const deleted = new Set(o.deleted);
  const establishments = upsert(d.establishments, o.establishments.filter((e) => e.townId === d.town.id))
    .filter((e) => !deleted.has(e.id))
    .map((e) => {
      const hours = o.hours[e.id];
      const sponsored = o.placements.some((p) => p.establishmentId === e.id && p.paid && p.startsAt <= today && today <= p.endsAt);
      const editorial = o.placements.some((p) => p.establishmentId === e.id && !p.paid && p.kind === "featured" && p.startsAt <= today && today <= p.endsAt);
      const patched = o.profiles[e.id] ? applyProfilePatch(e, o.profiles[e.id], today) : e;
      return {
        ...patched,
        verifiedBusiness: e.verifiedBusiness || o.verified.includes(e.id),
        featured: o.featured[e.id] ?? (e.featured || editorial),
        rank: e.id in o.ranks ? o.ranks[e.id] : e.rank,
        sponsored: e.sponsored || sponsored,
        hours: hours
          ? { windows: hours, meta: { sourceIds: [], verifiedAt: today, confidence: "confirmed" as const, note: "Updated by the verified business." } }
          : e.hours,
        exceptions: [...e.exceptions, ...o.exceptions.filter((x) => x.establishmentId === e.id).map((x) => x.exception)].filter((x) => !deleted.has(x.id)),
        announcements: [...o.announcements.filter((x) => x.establishmentId === e.id).map((x) => x.announcement), ...e.announcements].filter((x) => !deleted.has(x.id)),
      };
    });
  const ids = new Set(establishments.map((e) => e.id));
  return {
    ...d,
    establishments,
    specials: upsert(d.specials, o.specials).filter((s) => !deleted.has(s.id) && ids.has(s.establishmentId)),
    happyHours: upsert(d.happyHours, o.happyHours).filter((s) => !deleted.has(s.id) && ids.has(s.establishmentId)),
    events: upsert(d.events, o.events).filter((s) => !deleted.has(s.id) && ids.has(s.establishmentId)),
  };
}

export const newId = (prefix: string) =>
  `${prefix}-${(globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2)).slice(0, 8)}`;
