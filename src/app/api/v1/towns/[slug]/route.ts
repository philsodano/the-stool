import { NextResponse } from "next/server";
import { getTownDataset } from "@/lib/data/repository";

/** GET /api/v1/towns/:slug: the full published dataset for a town, with sources. */
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const loaded = await getTownDataset(slug);
  if (!loaded) return NextResponse.json({ error: "Town not found" }, { status: 404 });
  const { researchLog: _omit, ...data } = loaded.data;
  return NextResponse.json({ origin: loaded.origin, ...data }, { headers: { "cache-control": "public, max-age=60" } });
}
