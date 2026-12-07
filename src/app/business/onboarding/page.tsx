import type { Metadata } from "next";
import { Onboarding } from "./onboarding";
export const metadata: Metadata = { title: "Claim your bar" };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  return <Onboarding initialSlug={sp.venue ?? null} />;
}
