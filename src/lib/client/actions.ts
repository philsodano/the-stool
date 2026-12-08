"use client";
/**
 * Write operations used by the business dashboard, admin console and consumer reporting.
 *
 * Each action has two paths:
 *  - Supabase (when NEXT_PUBLIC_SUPABASE_* are set): writes through the user's session,
 *    so Row Level Security decides what is allowed. Caller should router.refresh().
 *  - Demo (no backend): writes to the in-browser overlay; changes show up immediately
 *    across the app in this browser only.
 */
import type { Announcement, CollegeTown, Establishment, HappyHour, ScheduleException, Special, StoolEvent, TimeWindow } from "@/lib/types";
import { hasSupabase } from "@/lib/config";
import { getBrowserSupabase } from "@/lib/supabase/client";
import { EMPTY_OVERLAY, newId, type AuditEntry, type DemoClaim, type DemoPlacement, type DemoReport, type Overlay, type ProfilePatch } from "@/lib/overlay";
import { createPersistedStore } from "./persisted";

export const overlayStore = createPersistedStore<Overlay>("stool:demo-overlay:v1", EMPTY_OVERLAY);

const audit = (actor: string, action: string, target: string, detail?: string) =>
  overlayStore.set((o) => ({
    ...o,
    audit: [{ id: newId("audit"), at: new Date().toISOString(), actor, action, target, detail } satisfies AuditEntry, ...o.audit].slice(0, 500),
  }));

export class ActionError extends Error {}

const sb = () => {
  const c = getBrowserSupabase();
  if (!c) throw new ActionError("Supabase is not configured");
  return c;
};
const unwrap = async <T,>(p: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<T> => {
  const { data, error } = await p;
  if (error) throw new ActionError(error.message);
  return data;
};

// ---------------------------------------------------------------------------
// Row converters (domain -> Postgres columns)
// ---------------------------------------------------------------------------
type ScheduleRow = { schedule_kind: string; days: number[] | null; weeks_of_month: number[] | null; one_time_date: string | null; start_time: string | null; end_time: string | null; all_day: boolean };
function scheduleRow(s: Special["schedule"]): ScheduleRow {
  if (s.kind === "recurring")
    return { schedule_kind: "recurring", days: s.days, weeks_of_month: s.weeksOfMonth ?? null, one_time_date: null, start_time: s.start, end_time: s.end, all_day: !!s.allDay };
  if (s.kind === "one_time") return { schedule_kind: "one_time", days: null, weeks_of_month: null, one_time_date: s.date, start_time: s.start, end_time: s.end, all_day: false };
  return { schedule_kind: "unscheduled", days: null, weeks_of_month: null, one_time_date: null, start_time: null, end_time: null, all_day: false };
}
const isUuid = (id: string) => /^[0-9a-f-]{36}$/i.test(id);

// ---------------------------------------------------------------------------
// Business content
// ---------------------------------------------------------------------------
export async function saveSpecial(s: Special): Promise<void> {
  if (hasSupabase) {
    const row = {
      establishment_id: s.establishmentId,
      happy_hour_id: s.happyHourId ?? null,
      title: s.title,
      description: s.description ?? null,
      category: s.category,
      deal_types: s.dealTypes,
      price: s.price,
      price_text: s.priceText,
      restrictions: s.restrictions,
      valid_from: s.validFrom ?? null,
      valid_until: s.validUntil ?? null,
      moderation: "published",
      ...scheduleRow(s.schedule),
    };
    if (isUuid(s.id)) await unwrap(sb().from("specials").update(row).eq("id", s.id));
    else await unwrap(sb().from("specials").insert(row));
    return;
  }
  overlayStore.set((o) => ({ ...o, specials: [...o.specials.filter((x) => x.id !== s.id), s], deleted: o.deleted.filter((x) => x !== s.id) }));
  audit("business", "publish_special", s.id, s.title);
}

export async function saveHappyHour(h: HappyHour, items: Special[]): Promise<void> {
  if (hasSupabase) {
    const row = {
      establishment_id: h.establishmentId,
      title: h.title,
      days: h.schedule.days,
      start_time: h.schedule.start,
      end_time: h.schedule.end,
      notes: h.notes ?? null,
      moderation: "published",
    };
    const saved = isUuid(h.id)
      ? await unwrap(sb().from("happy_hours").update(row).eq("id", h.id).select("id").single())
      : await unwrap(sb().from("happy_hours").insert(row).select("id").single());
    for (const it of items) await saveSpecial({ ...it, happyHourId: (saved as { id: string }).id, schedule: h.schedule });
    return;
  }
  overlayStore.set((o) => ({
    ...o,
    happyHours: [...o.happyHours.filter((x) => x.id !== h.id), h],
    specials: [...o.specials.filter((x) => !items.some((i) => i.id === x.id)), ...items.map((i) => ({ ...i, happyHourId: h.id, schedule: h.schedule }))],
  }));
  audit("business", "publish_happy_hour", h.id, h.title);
}

export async function saveEvent(e: StoolEvent): Promise<void> {
  if (hasSupabase) {
    const row = {
      establishment_id: e.establishmentId,
      title: e.title,
      kind: e.kind,
      performer: e.performer,
      description: e.description,
      cover_charge: e.coverCharge,
      cover_text: e.coverText,
      age_restriction: e.ageRestriction,
      moderation: "published",
      ...scheduleRow(e.schedule),
    };
    if (isUuid(e.id)) await unwrap(sb().from("events").update(row).eq("id", e.id));
    else await unwrap(sb().from("events").insert(row));
    return;
  }
  overlayStore.set((o) => ({ ...o, events: [...o.events.filter((x) => x.id !== e.id), e], deleted: o.deleted.filter((x) => x !== e.id) }));
  audit("business", "publish_event", e.id, e.title);
}

export async function archiveItem(table: "specials" | "events" | "happy_hours" | "schedule_exceptions" | "announcements", id: string): Promise<void> {
  if (hasSupabase) {
    if (table === "schedule_exceptions") await unwrap(sb().from(table).delete().eq("id", id));
    else await unwrap(sb().from(table).update({ moderation: "archived" }).eq("id", id));
    return;
  }
  overlayStore.set((o) => ({ ...o, deleted: [...new Set([...o.deleted, id])] }));
  audit("business", `archive_${table}`, id);
}

export async function saveHours(establishmentId: string, windows: TimeWindow[]): Promise<void> {
  if (hasSupabase) {
    const c = sb();
    await unwrap(c.from("operating_hours").delete().eq("establishment_id", establishmentId).eq("kind", "venue"));
    if (windows.length)
      await unwrap(c.from("operating_hours").insert(windows.map((w) => ({ establishment_id: establishmentId, kind: "venue", day_of_week: w.day, opens: w.open, closes: w.close, label: w.label ?? null }))));
    await unwrap(c.from("establishments").update({ hours_confidence: "confirmed", last_verified_at: new Date().toISOString().slice(0, 10), hours_note: "Updated by the verified business." }).eq("id", establishmentId));
    return;
  }
  overlayStore.set((o) => ({ ...o, hours: { ...o.hours, [establishmentId]: windows } }));
  audit("business", "update_hours", establishmentId);
}

export async function addException(establishmentId: string, x: ScheduleException): Promise<void> {
  if (hasSupabase) {
    await unwrap(
      sb().from("schedule_exceptions").insert({
        establishment_id: establishmentId,
        start_date: x.startDate,
        end_date: x.endDate,
        days: x.days ?? null,
        type: x.type,
        windows: x.windows ?? null,
        label: x.label,
        confidence: "confirmed",
      }),
    );
    return;
  }
  overlayStore.set((o) => ({ ...o, exceptions: [...o.exceptions, { establishmentId, exception: x }] }));
  audit("business", "schedule_change", establishmentId, x.label);
}

export async function addAnnouncement(establishmentId: string, a: Announcement): Promise<void> {
  if (hasSupabase) {
    await unwrap(sb().from("announcements").insert({ establishment_id: establishmentId, title: a.title, body: a.body, expires_at: a.expiresAt ?? null }));
    return;
  }
  overlayStore.set((o) => ({ ...o, announcements: [{ establishmentId, announcement: a }, ...o.announcements] }));
  audit("business", "announcement", establishmentId, a.title);
}

export async function updateProfile(establishmentId: string, patch: ProfilePatch): Promise<void> {
  if (hasSupabase) {
    await unwrap(
      sb()
        .from("establishments")
        .update({
          ...(patch.description !== undefined ? { description: patch.description } : {}),
          ...(patch.phone !== undefined ? { phone: patch.phone } : {}),
          ...(patch.website !== undefined ? { website: patch.website } : {}),
          ...(patch.atmosphere !== undefined ? { atmosphere: patch.atmosphere } : {}),
          ...(patch.entryPolicy !== undefined ? { entry_policy: patch.entryPolicy, entry_policy_confidence: "confirmed" } : {}),
        })
        .eq("id", establishmentId),
    );
    return;
  }
  overlayStore.set((o) => ({ ...o, profiles: { ...o.profiles, [establishmentId]: { ...o.profiles[establishmentId], ...patch } } }));
  audit("business", "update_profile", establishmentId);
}

// ---------------------------------------------------------------------------
// Verification / onboarding
// ---------------------------------------------------------------------------
export async function submitClaim(c: Omit<DemoClaim, "id" | "status" | "createdAt">): Promise<void> {
  if (hasSupabase) {
    const client = sb();
    const { data: user } = await client.auth.getUser();
    if (!user.user) throw new ActionError("Sign in first to claim a business.");
    const account = await unwrap(
      client.from("business_accounts").insert({ legal_name: c.businessName, contact_name: c.contactName, contact_email: c.contactEmail, created_by: user.user.id }).select("id").single(),
    );
    await unwrap(
      client.from("verification_requests").insert({
        establishment_id: c.establishmentId,
        business_account_id: (account as { id: string }).id,
        requested_by: user.user.id,
        claimant_role: c.role,
        liquor_license_number: c.licenseNumber || null,
        evidence_notes: c.evidence || null,
      }),
    );
    return;
  }
  overlayStore.set((o) => ({ ...o, claims: [{ ...c, id: newId("claim"), status: "submitted", createdAt: new Date().toISOString() }, ...o.claims] }));
  audit(c.contactEmail, "submit_claim", c.establishmentId, c.businessName);
}

export async function decideClaim(id: string, approve: boolean, note: string): Promise<void> {
  if (hasSupabase) {
    await unwrap(sb().rpc("decide_verification", { request_id: id, approve, notes: note || null }));
    return;
  }
  overlayStore.set((o) => {
    const claim = o.claims.find((c) => c.id === id);
    if (!claim) return o;
    return {
      ...o,
      claims: o.claims.map((c) => (c.id === id ? { ...c, status: approve ? "approved" : "rejected", reviewerNote: note } : c)),
      verified: approve ? [...new Set([...o.verified, claim.establishmentId])] : o.verified,
      memberships: approve ? [...new Set([...o.memberships, claim.establishmentId])] : o.memberships,
    };
  });
  audit("admin", approve ? "approve_claim" : "reject_claim", id, note);
}

// ---------------------------------------------------------------------------
// Reports
// ---------------------------------------------------------------------------
export async function submitReport(r: Omit<DemoReport, "id" | "status" | "createdAt">): Promise<{ id: string }> {
  const res = await fetch("/api/reports", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ establishmentId: r.establishmentId, targetType: r.targetType, targetId: r.targetId, reason: r.reason, details: r.details }),
  });
  const body = (await res.json().catch(() => ({}))) as { id?: string; error?: string; stored?: "database" | "none" };
  if (!res.ok) throw new ActionError(body.error ?? "Could not submit report");
  const id = body.id ?? newId("report");
  if (!hasSupabase) overlayStore.set((o) => ({ ...o, reports: [{ ...r, id, status: "open", createdAt: new Date().toISOString() }, ...o.reports] }));
  return { id };
}

export async function resolveReport(id: string, status: "resolved" | "dismissed", note: string): Promise<void> {
  if (hasSupabase) {
    const { data: user } = await sb().auth.getUser();
    await unwrap(sb().from("reports").update({ status, resolution_note: note, resolved_by: user.user?.id ?? null, resolved_at: new Date().toISOString() }).eq("id", id));
    return;
  }
  overlayStore.set((o) => ({ ...o, reports: o.reports.map((r) => (r.id === id ? { ...r, status, resolutionNote: note } : r)) }));
  audit("admin", `report_${status}`, id, note);
}

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------
export async function adminAddEstablishment(e: Establishment): Promise<void> {
  if (hasSupabase) {
    const c = sb();
    const saved = await unwrap(
      c
        .from("establishments")
        .insert({
          town_id: e.townId,
          slug: e.slug,
          name: e.name,
          address: e.address,
          lat: e.lat,
          lng: e.lng,
          phone: e.phone,
          website: e.website,
          description: e.description,
          categories: e.categories,
          last_verified_at: e.lastVerifiedAt,
          hours_confidence: "unconfirmed",
        })
        .select("id")
        .single(),
    );
    if (e.hours.windows.length)
      await unwrap(c.from("operating_hours").insert(e.hours.windows.map((w) => ({ establishment_id: (saved as { id: string }).id, day_of_week: w.day, opens: w.open, closes: w.close }))));
    return;
  }
  overlayStore.set((o) => ({ ...o, establishments: [...o.establishments.filter((x) => x.id !== e.id), e], deleted: o.deleted.filter((x) => x !== e.id) }));
  audit("admin", "add_establishment", e.id, e.name);
}

export async function adminRemoveEstablishment(id: string, name: string): Promise<void> {
  if (hasSupabase) {
    await unwrap(sb().from("establishments").update({ status: "closed" }).eq("id", id));
    return;
  }
  overlayStore.set((o) => ({ ...o, deleted: [...new Set([...o.deleted, id])] }));
  audit("admin", "remove_establishment", id, name);
}

export async function adminSetFeatured(id: string, featured: boolean): Promise<void> {
  if (hasSupabase) {
    await unwrap(sb().from("establishments").update({ featured }).eq("id", id));
    return;
  }
  overlayStore.set((o) => ({ ...o, featured: { ...o.featured, [id]: featured } }));
  audit("admin", featured ? "feature" : "unfeature", id);
}

/** Editorial default order (1 = first). The admin UI sends the full renumbered list so ranks stay 1..n. */
export async function adminSetRanks(order: { id: string; rank: number | null }[]): Promise<void> {
  if (hasSupabase) {
    const c = sb();
    for (const r of order) await unwrap(c.from("establishments").update({ rank: r.rank }).eq("id", r.id));
    return;
  }
  overlayStore.set((o) => ({ ...o, ranks: { ...o.ranks, ...Object.fromEntries(order.map((r) => [r.id, r.rank])) } }));
  audit("admin", "set_ranks", order.filter((r) => r.rank !== null).length + " ranked", order.filter((r) => r.rank !== null).sort((a, b) => a.rank! - b.rank!).map((r) => r.id).slice(0, 5).join(", "));
}

export async function adminAddPlacement(p: Omit<DemoPlacement, "id">): Promise<void> {
  if (hasSupabase) {
    await unwrap(
      sb().from("placements").insert({
        town_id: p.townId,
        kind: p.kind,
        establishment_id: p.establishmentId,
        paid: p.paid,
        label: p.paid ? "Sponsored" : "Featured",
        starts_at: p.startsAt,
        ends_at: p.endsAt,
      }),
    );
    return;
  }
  overlayStore.set((o) => ({ ...o, placements: [...o.placements, { ...p, id: newId("placement") }] }));
  audit("admin", "add_placement", p.establishmentId, `${p.kind} ${p.paid ? "(paid)" : "(editorial)"} ${p.startsAt} → ${p.endsAt}`);
}

export async function adminAddTown(t: CollegeTown, university: { name: string; shortName: string; slug: string }): Promise<void> {
  if (hasSupabase) {
    const c = sb();
    const uni = await unwrap(c.from("universities").upsert({ slug: university.slug, name: university.name, short_name: university.shortName }, { onConflict: "slug" }).select("id").single());
    await unwrap(
      c.from("college_towns").insert({
        slug: t.slug,
        name: t.name,
        state: t.state,
        timezone: t.timezone,
        university_id: (uni as { id: string }).id,
        center_lat: t.center.lat,
        center_lng: t.center.lng,
        bounds_south: t.bounds[0][0],
        bounds_west: t.bounds[0][1],
        bounds_north: t.bounds[1][0],
        bounds_east: t.bounds[1][1],
        coverage_area: t.coverageArea,
        status: t.status,
      }),
    );
    return;
  }
  overlayStore.set((o) => ({ ...o, towns: [...o.towns.filter((x) => x.slug !== t.slug), t] }));
  audit("admin", "add_town", t.slug, `${t.name}, ${t.state} (${university.name})`);
}

export async function adminSetTierActive(slug: string, active: boolean): Promise<void> {
  if (hasSupabase) {
    await unwrap(sb().from("subscription_tiers").update({ active }).eq("slug", slug));
    return;
  }
  overlayStore.set((o) => ({ ...o, tiersActive: { ...o.tiersActive, [slug]: active } }));
  audit("admin", active ? "activate_tier" : "deactivate_tier", slug);
}

// ---------------------------------------------------------------------------
// Analytics (privacy-light: no user ids, no IPs stored)
// ---------------------------------------------------------------------------
export function track(establishmentId: string, name: "profile_view" | "special_view" | "event_view" | "directions_click" | "website_click" | "favorite_add" | "share", targetId?: string) {
  if (!hasSupabase) {
    overlayStore.set((o) => {
      const forEst = { ...(o.analytics[establishmentId] ?? {}) };
      forEst[name] = (forEst[name] ?? 0) + 1;
      return { ...o, analytics: { ...o.analytics, [establishmentId]: forEst } };
    });
    return;
  }
  void fetch("/api/track", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ establishmentId, name, targetId }),
    keepalive: true,
  }).catch(() => undefined);
}
