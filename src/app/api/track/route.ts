import { NextResponse } from "next/server";
import { z } from "zod";
import { getPublicSupabase } from "@/lib/supabase/server";
import { fingerprint, rateLimit } from "@/lib/rate-limit";

const TrackSchema = z.object({
  establishmentId: z.string().uuid(),
  name: z.enum(["profile_view", "special_view", "event_view", "directions_click", "website_click", "favorite_add", "share"]),
  targetId: z.string().max(64).optional(),
});

/** POST /api/track: anonymous engagement counters for the business dashboard. */
export async function POST(req: Request) {
  const fp = await fingerprint(req);
  if (!rateLimit(`track:${fp}`, 120, 60 * 1000)) return new NextResponse(null, { status: 204 });
  const parsed = TrackSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid event" }, { status: 400 });
  const sb = getPublicSupabase();
  if (sb) await sb.from("analytics_events").insert({ establishment_id: parsed.data.establishmentId, name: parsed.data.name, target_id: parsed.data.targetId ?? null, session_hash: fp });
  return new NextResponse(null, { status: 204 });
}
