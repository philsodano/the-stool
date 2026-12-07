import type { Metadata } from "next";
import { ExploreScreen } from "./explore-screen";

export const metadata: Metadata = { title: "Explore" };

export default async function ExplorePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  return <ExploreScreen initialView={sp.view === "map" ? "map" : "list"} />;
}
