import type { Metadata } from "next";
import { SpecialsScreen } from "./specials-screen";

export const metadata: Metadata = { title: "Specials" };

export default async function SpecialsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const day = Math.min(6, Math.max(0, Number(sp.day ?? 0) || 0));
  return <SpecialsScreen initialDay={day} initialNow={sp.now === "1"} />;
}
