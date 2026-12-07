import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTownDataset } from "@/lib/data/repository";
import { ButtonLink, Card } from "@/components/ui";
import { SetTownButton } from "./set-town";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const d = await getTownDataset(slug);
  return { title: d ? `${d.data.town.name}, ${d.data.town.state}` : "Town" };
}

export default async function TownLanding({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const loaded = await getTownDataset(slug);
  if (!loaded) notFound();
  const { town, college, establishments, specials, happyHours, events, sources } = loaded.data;
  const stats = [
    [establishments.length, "bars listed"],
    [happyHours.length, "happy hours"],
    [specials.length, "specials with prices or wording"],
    [events.length, "recurring & dated events"],
    [sources.length, "cited sources"],
  ] as const;
  return (
    <div className="space-y-8">
      <section className="rounded-[var(--radius-card)] bg-brand p-6 text-brand-ink sm:p-10">
        <p className="eyebrow !text-gold">{college.name}</p>
        <h1 className="font-display mt-2 text-5xl leading-none font-semibold sm:text-6xl">{town.name}, {town.state}</h1>
        <p className="mt-3 max-w-xl text-brand-ink/80">{town.tagline ?? "Know before you go."} Every bar on {town.coverageArea}, with specials sourced and dated.</p>
        <div className="mt-6 flex flex-wrap gap-2"><SetTownButton slug={town.slug} /><ButtonLink href="/explore?view=map" variant="secondary">See the map</ButtonLink></div>
      </section>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {stats.map(([n, l]) => (
          <Card key={l} className="p-4"><p className="tabular font-display text-3xl font-semibold">{n}</p><p className="text-sm text-muted">{l}</p></Card>
        ))}
      </div>
      <p className="text-sm text-muted">Coverage area: {town.coverageArea}. Timezone: {town.timezone}. Data last researched {establishments.map((e) => e.lastVerifiedAt).sort().at(-1)}.</p>
    </div>
  );
}
