/**
 * Generates supabase/seed.sql from the TypeScript launch datasets, so the app's local
 * fallback data and the Supabase database never drift apart.
 *
 *   npx tsx scripts/generate-seed-sql.ts
 */
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { allTownDatasets } from "../src/lib/data/seed";
import type { Schedule, TownDataset } from "../src/lib/types";

const q = (v: unknown): string => {
  if (v === null || v === undefined) return "null";
  if (typeof v === "number") return Number.isFinite(v) ? String(v) : "null";
  if (typeof v === "boolean") return v ? "true" : "false";
  return `'${String(v).replace(/'/g, "''")}'`;
};
const arr = (xs: readonly (string | number)[] | undefined | null, type: string) =>
  !xs || xs.length === 0 ? `'{}'::${type}[]` : `array[${xs.map((x) => q(x)).join(",")}]::${type}[]`;
const srcIds = (keys: string[]) =>
  keys.length === 0 ? `'{}'::uuid[]` : `array(select id from public.data_sources where external_key in (${keys.map(q).join(",")}))`;
const estId = (key: string) => `(select id from public.establishments where external_key = ${q(key)})`;

function scheduleCols(s: Schedule) {
  if (s.kind === "recurring")
    return { kind: "recurring", days: arr(s.days, "smallint"), wom: s.weeksOfMonth ? arr(s.weeksOfMonth, "smallint") : "null", date: "null", start: q(s.start), end: q(s.end), allDay: q(!!s.allDay) };
  if (s.kind === "one_time") return { kind: "one_time", days: "null", wom: "null", date: q(s.date), start: q(s.start), end: q(s.end), allDay: "false" };
  return { kind: "unscheduled", days: "null", wom: "null", date: "null", start: "null", end: "null", allDay: "false" };
}

function townSql(d: TownDataset): string[] {
  const out: string[] = [];
  const { town, college } = d;
  out.push(`-- ${town.name}, ${town.state}`);
  out.push(
    `insert into public.universities (slug, name, short_name) values (${q(college.slug)}, ${q(college.name)}, ${q(college.shortName)}) on conflict (slug) do nothing;`,
  );
  out.push(
    `insert into public.college_towns (slug, name, state, timezone, university_id, center_lat, center_lng, bounds_south, bounds_west, bounds_north, bounds_east, coverage_area, tagline, status, launched_at)
values (${q(town.slug)}, ${q(town.name)}, ${q(town.state)}, ${q(town.timezone)}, (select id from public.universities where slug = ${q(college.slug)}), ${town.center.lat}, ${town.center.lng}, ${town.bounds[0][0]}, ${town.bounds[0][1]}, ${town.bounds[1][0]}, ${town.bounds[1][1]}, ${q(town.coverageArea)}, ${q(town.tagline ?? null)}, ${q(town.status)}, ${town.status === "live" ? "now()" : "null"})
on conflict (slug) do nothing;`,
  );
  for (const s of d.sources) {
    out.push(
      `insert into public.data_sources (external_key, kind, label, url, checked_at, published_at, snapshot_at) values (${q(s.id)}, ${q(s.kind)}, ${q(s.label)}, ${q(s.url)}, ${q(s.checkedAt)}, ${q(s.publishedAt ?? null)}, ${q(s.snapshotAt ?? null)}) on conflict (external_key) do nothing;`,
    );
  }
  for (const e of d.establishments) {
    out.push(
      `insert into public.establishments (external_key, town_id, slug, name, address, lat, lng, phone, website, instagram_url, facebook_url, x_url, description, atmosphere, categories, outdoor_seating, sports_bar, live_music, cover_charge, entry_policy, entry_policy_confidence, hours_confidence, hours_note, hours_unknown_days, status, verified_business, last_verified_at, featured, rank)
values (${q(e.id)}, (select id from public.college_towns where slug = ${q(town.slug)}), ${q(e.slug)}, ${q(e.name)}, ${q(e.address)}, ${e.lat}, ${e.lng}, ${q(e.phone)}, ${q(e.website)}, ${q(e.socials.instagram ?? null)}, ${q(e.socials.facebook ?? null)}, ${q(e.socials.x ?? null)}, ${q(e.description)}, ${arr(e.atmosphere, "text")}, ${arr(e.categories, "text")}, ${q(e.features.outdoorSeating)}, ${q(e.features.sportsBar)}, ${q(e.features.liveMusic)}, ${q(e.features.coverCharge)}, ${q(e.entryPolicy.text)}, ${q(e.entryPolicy.meta.confidence)}, ${q(e.hours.meta.confidence)}, ${q(e.hours.meta.note ?? null)}, ${arr(e.hours.unknownDays ?? [], "smallint")}, ${q(e.status)}, ${q(e.verifiedBusiness)}, ${q(e.lastVerifiedAt)}, ${q(e.featured)}, ${e.rank ?? "null"})
on conflict (external_key) do nothing;`,
    );
    for (const s of e.sourceIds) {
      out.push(
        `insert into public.establishment_sources (establishment_id, source_id) select ${estId(e.id)}, id from public.data_sources where external_key = ${q(s)} on conflict do nothing;`,
      );
    }
    for (const w of e.hours.windows) {
      out.push(
        `insert into public.operating_hours (establishment_id, kind, day_of_week, opens, closes, label) values (${estId(e.id)}, 'venue', ${w.day}, ${q(w.open)}, ${q(w.close)}, ${q(w.label ?? null)});`,
      );
    }
    for (const x of e.exceptions) {
      out.push(
        `insert into public.schedule_exceptions (external_key, establishment_id, start_date, end_date, days, type, windows, label, confidence, note, source_ids, verified_at) values (${q(x.id)}, ${estId(e.id)}, ${q(x.startDate)}, ${q(x.endDate)}, ${x.days ? arr(x.days, "smallint") : "null"}, ${q(x.type)}, ${x.windows ? q(JSON.stringify(x.windows)) + "::jsonb" : "null"}, ${q(x.label)}, ${q(x.meta.confidence)}, ${q(x.meta.note ?? null)}, ${srcIds(x.meta.sourceIds)}, ${q(x.meta.verifiedAt)}) on conflict (external_key) do nothing;`,
      );
    }
    for (const a of e.announcements) {
      out.push(
        `insert into public.announcements (external_key, establishment_id, title, body, posted_at, expires_at, confidence, note, source_ids) values (${q(a.id)}, ${estId(e.id)}, ${q(a.title)}, ${q(a.body)}, ${q(a.postedAt)}, ${q(a.expiresAt ?? null)}, ${q(a.meta.confidence)}, ${q(a.meta.note ?? null)}, ${srcIds(a.meta.sourceIds)}) on conflict (external_key) do nothing;`,
      );
    }
  }
  for (const h of d.happyHours) {
    out.push(
      `insert into public.happy_hours (external_key, establishment_id, title, days, start_time, end_time, notes, menu_only, confidence, confidence_note, source_ids, verified_at) values (${q(h.id)}, ${estId(h.establishmentId)}, ${q(h.title)}, ${arr(h.schedule.days, "smallint")}, ${q(h.schedule.start)}, ${q(h.schedule.end)}, ${q(h.notes ?? null)}, ${q(!!h.menuOnly)}, ${q(h.meta.confidence)}, ${q(h.meta.note ?? null)}, ${srcIds(h.meta.sourceIds)}, ${q(h.meta.verifiedAt)}) on conflict (external_key) do nothing;`,
    );
  }
  for (const s of d.specials) {
    const c = scheduleCols(s.schedule);
    out.push(
      `insert into public.specials (external_key, establishment_id, happy_hour_id, title, description, category, deal_types, price, price_text, restrictions, schedule_kind, days, weeks_of_month, one_time_date, start_time, end_time, all_day, valid_from, valid_until, confidence, confidence_note, source_ids, verified_at)
values (${q(s.id)}, ${estId(s.establishmentId)}, ${s.happyHourId ? `(select id from public.happy_hours where external_key = ${q(s.happyHourId)})` : "null"}, ${q(s.title)}, ${q(s.description ?? null)}, ${q(s.category)}, ${arr(s.dealTypes, "public.deal_type")}, ${q(s.price)}, ${q(s.priceText)}, ${q(s.restrictions)}, ${q(c.kind)}, ${c.days}, ${c.wom}, ${c.date}, ${c.start}, ${c.end}, ${c.allDay}, ${q(s.validFrom ?? null)}, ${q(s.validUntil ?? null)}, ${q(s.meta.confidence)}, ${q(s.meta.note ?? null)}, ${srcIds(s.meta.sourceIds)}, ${q(s.meta.verifiedAt)})
on conflict (external_key) do nothing;`,
    );
  }
  for (const v of d.events) {
    const c = scheduleCols(v.schedule);
    out.push(
      `insert into public.events (external_key, establishment_id, title, kind, performer, description, schedule_kind, days, weeks_of_month, one_time_date, start_time, end_time, cover_charge, cover_text, age_restriction, confidence, confidence_note, source_ids, verified_at)
values (${q(v.id)}, ${estId(v.establishmentId)}, ${q(v.title)}, ${q(v.kind)}, ${q(v.performer)}, ${q(v.description)}, ${q(c.kind)}, ${c.days}, ${c.wom}, ${c.date}, ${c.start}, ${c.end}, ${q(v.coverCharge)}, ${q(v.coverText)}, ${q(v.ageRestriction)}, ${q(v.meta.confidence)}, ${q(v.meta.note ?? null)}, ${srcIds(v.meta.sourceIds)}, ${q(v.meta.verifiedAt)})
on conflict (external_key) do nothing;`,
    );
  }
  return out;
}

const header = `-- GENERATED by scripts/generate-seed-sql.ts. Do not edit by hand.
-- Source of truth: src/lib/data/seed/*.ts
begin;
`;
const tiers = `
-- Subscription tiers exist but stay inactive until monetization launches.
insert into public.subscription_tiers (slug, name, monthly_price_cents, features, active) values
  ('free', 'Verified (Free)', 0, '["Verified checkmark","Edit hours, specials, events","Basic analytics"]', true),
  ('pro', 'Pro', 0, '["Advanced analytics","Scheduled promotions","Priority support"]', false)
on conflict (slug) do nothing;
`;
const body = allTownDatasets.flatMap(townSql).join("\n");
const sql = `${header}${body}\n${tiers}\ncommit;\n`;
const outPath = resolve(import.meta.dirname, "../supabase/seed.sql");
writeFileSync(outPath, sql);
console.log(`Wrote ${outPath} (${sql.length.toLocaleString()} bytes)`);
