import { NextResponse } from "next/server";
import { getTownDataset } from "@/lib/data/repository";
import { zonedNow } from "@/lib/engine/time";
import { eventOccurrences, happyHourViews, venueViews } from "@/lib/derive";

/**
 * GET /api/v1/towns/:slug/now[?at=YYYY-MM-DDTHH:MM]
 * Server-computed "what's happening" snapshot, so native apps share the exact engine.
 */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const loaded = await getTownDataset(slug);
  if (!loaded) return NextResponse.json({ error: "Town not found" }, { status: 404 });
  const d = loaded.data;
  const at = new URL(req.url).searchParams.get("at");
  let now = zonedNow(d.town.timezone);
  const m = at && /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})$/.exec(at);
  if (m) {
    const [y, mo, dd] = m[1].split("-").map(Number);
    now = { date: m[1], weekday: new Date(Date.UTC(y, mo - 1, dd)).getUTCDay() as typeof now.weekday, minutes: Number(m[2]) * 60 + Number(m[3]), timezone: d.town.timezone };
  } else if (at) {
    return NextResponse.json({ error: "at must be YYYY-MM-DDTHH:MM in town-local time" }, { status: 400 });
  }
  const venues = venueViews(d, now).map((v) => ({
    id: v.venue.id,
    slug: v.venue.slug,
    name: v.venue.name,
    open: { state: v.open.state, label: v.open.label, confidence: v.open.confidence },
    happyHourNow: v.happyHourNow?.happyHour.id ?? null,
    happyHourUnconfirmedNow: v.happyHourMaybe?.happyHour.id ?? null,
    happyHourStartsSoon: v.happyHourSoon?.happyHour.id ?? null,
    liveMusicTonight: v.liveMusicTonight,
  }));
  const happyHours = happyHourViews(d, now).map((h) => ({ id: h.happyHour.id, venue: h.venue.slug, timing: h.status.timing, live: h.status.live, confidence: h.status.confidence, start: h.status.occurrence?.start ?? null, end: h.status.occurrence?.end ?? null }));
  const tonight = eventOccurrences(d, now, now.date, now.date).map((e) => ({ id: e.event.id, title: e.event.title, venue: e.venue.slug, start: e.occurrence.start, confidence: e.event.meta.confidence }));
  return NextResponse.json({ town: d.town.slug, now, venues, happyHours, tonight }, { headers: { "cache-control": "no-store" } });
}
