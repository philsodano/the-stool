import "server-only";
import type { CollegeTown, TownDataset } from "@/lib/types";
import { hasSupabase } from "@/lib/config";
import { getPublicSupabase } from "@/lib/supabase/server";
import { allTownDatasets, DEFAULT_TOWN_SLUG } from "./seed";
import { mapTownRows } from "./supabase-mapper";

export type DataOrigin = "supabase" | "seed";

export interface LoadedDataset {
  data: TownDataset;
  origin: DataOrigin;
  /** Set when Supabase was configured but failed and we fell back to seed data. */
  fallbackReason?: string;
}

function seedFor(slug: string): TownDataset | undefined {
  return allTownDatasets.find((d) => d.town.slug === slug);
}

export async function listTowns(): Promise<CollegeTown[]> {
  const sb = getPublicSupabase();
  if (sb) {
    const { data, error } = await sb.from("college_towns").select("*").neq("status", "draft").order("name");
    if (!error && data?.length) {
      return data.map((t) => mapTownRows({ town: t, university: null, establishments: [], hours: [], exceptions: [], announcements: [], establishmentSources: [], happyHours: [], specials: [], events: [], sources: [] }).town);
    }
  }
  return allTownDatasets.map((d) => d.town);
}

/**
 * Loads everything a consumer screen needs for one town in a single round of queries.
 * Falls back to the bundled seed dataset when Supabase isn't configured or errors.
 */
export async function getTownDataset(slug: string = DEFAULT_TOWN_SLUG): Promise<LoadedDataset | null> {
  const seed = seedFor(slug);
  if (!hasSupabase) return seed ? { data: seed, origin: "seed" } : null;

  const sb = getPublicSupabase()!;
  try {
    const { data: town, error: townErr } = await sb.from("college_towns").select("*").eq("slug", slug).maybeSingle();
    if (townErr) throw townErr;
    if (!town) return seed ? { data: seed, origin: "seed", fallbackReason: "Town not found in database" } : null;

    const [{ data: university }, { data: establishments, error: estErr }] = await Promise.all([
      town.university_id ? sb.from("universities").select("*").eq("id", town.university_id).maybeSingle() : Promise.resolve({ data: null }),
      sb.from("establishments").select("*").eq("town_id", town.id).neq("status", "closed"),
    ]);
    if (estErr) throw estErr;
    const ids = (establishments ?? []).map((e) => e.id);
    const inEst = (table: string) => sb.from(table).select("*").in("establishment_id", ids) as unknown as Promise<{ data: Record<string, unknown>[] | null; error: unknown }>;
    const [hours, exceptions, announcements, estSources, happyHours, specials, events, sources] = await Promise.all([
      inEst("operating_hours"),
      inEst("schedule_exceptions"),
      inEst("announcements"),
      inEst("establishment_sources"),
      sb.from("happy_hours").select("*").in("establishment_id", ids).eq("moderation", "published"),
      sb.from("specials").select("*").in("establishment_id", ids).eq("moderation", "published"),
      sb.from("events").select("*").in("establishment_id", ids).eq("moderation", "published"),
      sb.from("data_sources").select("*"),
    ]);
    for (const r of [hours, exceptions, announcements, estSources, happyHours, specials, events, sources]) if (r.error) throw r.error;

    const data = mapTownRows({
      town,
      university: university ?? null,
      establishments: establishments ?? [],
      hours: hours.data ?? [],
      exceptions: exceptions.data ?? [],
      announcements: announcements.data ?? [],
      establishmentSources: estSources.data ?? [],
      happyHours: happyHours.data ?? [],
      specials: specials.data ?? [],
      events: events.data ?? [],
      sources: sources.data ?? [],
    });
    // Sponsored flags come only from active paid placements.
    const { data: placements } = await sb.from("placements").select("establishment_id, paid").eq("town_id", town.id).eq("paid", true);
    const sponsored = new Set((placements ?? []).map((p) => p.establishment_id));
    for (const e of data.establishments) e.sponsored = sponsored.has(e.id);
    data.researchLog = seed?.researchLog ?? [];
    return { data, origin: "supabase" };
  } catch (e) {
    const reason = e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e);
    console.error("[repository] Supabase load failed, using seed data:", reason);
    return seed ? { data: seed, origin: "seed", fallbackReason: reason } : null;
  }
}
