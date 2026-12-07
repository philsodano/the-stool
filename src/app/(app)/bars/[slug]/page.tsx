import type { Metadata } from "next";
import { allTownDatasets } from "@/lib/data/seed";
import { BarScreen } from "./bar-screen";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const e = allTownDatasets.flatMap((d) => d.establishments).find((x) => x.slug === slug);
  return e ? { title: e.name, description: e.description } : { title: "Bar" };
}

export default async function BarPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <BarScreen slug={slug} />;
}
