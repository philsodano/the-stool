import { NextResponse } from "next/server";
import { z } from "zod";
import { getServerSupabase } from "@/lib/supabase/server";
import { fingerprint, rateLimit } from "@/lib/rate-limit";

const ReportSchema = z.object({
  establishmentId: z.string().max(64).nullable(),
  targetType: z.enum(["establishment", "hours", "happy_hour", "special", "event", "other"]),
  targetId: z.string().max(64).nullable(),
  reason: z.enum(["wrong_price", "wrong_time", "no_longer_offered", "closed", "wrong_info", "other"]),
  details: z.string().max(1000).default(""),
});

const isUuid = (s: string | null) => !!s && /^[0-9a-f-]{36}$/i.test(s);

/** POST /api/reports: anyone can report inaccurate info (validated + rate limited). */
export async function POST(req: Request) {
  const fp = await fingerprint(req);
  if (!rateLimit(`report:${fp}`, 10, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many reports. Try again later." }, { status: 429 });
  }
  const parsed = ReportSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid report", issues: parsed.error.issues.map((i) => i.message) }, { status: 400 });
  const r = parsed.data;

  const sb = await getServerSupabase();
  if (!sb) {
    // Demo mode: the client keeps the report in its local admin queue.
    return NextResponse.json({ id: null, stored: "none" }, { status: 202 });
  }
  const { data: user } = await sb.auth.getUser();
  const { data, error } = await sb
    .from("reports")
    .insert({
      establishment_id: isUuid(r.establishmentId) ? r.establishmentId : null,
      target_type: r.targetType,
      target_id: r.targetId,
      reason: r.reason,
      details: r.details || null,
      reporter_id: user.user?.id ?? null,
      reporter_fingerprint: fp,
    })
    .select("id")
    .single();
  if (error) return NextResponse.json({ error: "Could not save report" }, { status: 500 });
  return NextResponse.json({ id: data.id, stored: "database" }, { status: 201 });
}
