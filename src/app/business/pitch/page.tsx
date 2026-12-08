import type { Metadata } from "next";
import { Pitch } from "./pitch";
export const metadata: Metadata = { title: "For bar managers" };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  return <Pitch initialSlug={sp.venue ?? null} />;
}
