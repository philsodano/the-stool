import { NextResponse } from "next/server";
import { listTowns } from "@/lib/data/repository";

/** GET /api/v1/towns: public JSON API (for future iOS/Android clients). */
export async function GET() {
  return NextResponse.json({ towns: await listTowns() }, { headers: { "cache-control": "public, max-age=300" } });
}
