import type { Metadata } from "next";
import Link from "next/link";
import { listTowns } from "@/lib/data/repository";
import { Badge, Card } from "@/components/ui";

export const metadata: Metadata = { title: "College towns" };

export default async function TownsPage() {
  const towns = await listTowns();
  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">Launch markets</p>
        <h1 className="font-display text-4xl font-semibold">College towns</h1>
        <p className="mt-1 max-w-xl text-muted">The Stool launches one town at a time, starting with every bar we can verify on the main drag. Each town gets its own directory, specials database, calendar and map.</p>
      </header>
      <div className="grid gap-3 sm:grid-cols-2">
        {towns.map((t) => (
          <Link key={t.slug} href={`/towns/${t.slug}`}>
            <Card className="p-5 hover:bg-surface-2">
              <div className="flex items-center justify-between"><p className="font-display text-2xl font-semibold">{t.name}, {t.state}</p><Badge tone={t.status === "live" ? "live" : "muted"}>{t.status === "live" ? "Live" : "Coming soon"}</Badge></div>
              <p className="mt-1 text-sm text-muted">{t.coverageArea}</p>
            </Card>
          </Link>
        ))}
      </div>
      <p className="text-sm text-muted">Want The Stool in your town? Admins can launch a new market from the admin console without code changes.</p>
    </div>
  );
}
