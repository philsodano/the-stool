"use client";
import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { useTown } from "@/lib/client/data-context";
import { requestLocation, useUserLocation } from "@/lib/client/location";
import { compareRank, specialViews, venueMatches, venueViews, type FilterKey } from "@/lib/derive";
import { FilterChips, SearchBox, useToggleSet } from "@/components/filters";
import { VenueCard } from "@/components/cards";
import { Button, Chip, EmptyState } from "@/components/ui";

const MapView = dynamic(() => import("@/components/map-view").then((m) => m.MapView), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center text-sm text-muted">Loading map…</div>,
});

type Sort = "top" | "status" | "name" | "distance";

export function ExploreScreen({ initialView }: { initialView: "list" | "map" }) {
  const { data, now } = useTown();
  const loc = useUserLocation();
  const [view, setView] = useState(initialView);
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<Set<FilterKey>>(new Set());
  const [sort, setSort] = useState<Sort>("top");
  const [selected, setSelected] = useState<string | null>(null);
  const toggle = useToggleSet(filters, setFilters);

  const specials = useMemo(() => specialViews(data, now), [data, now]);
  const all = useMemo(() => venueViews(data, now, loc.loc), [data, now, loc.loc]);
  const venues = useMemo(() => {
    const list = all.filter((v) => venueMatches(v, filters, specials, query));
    const score = (v: (typeof list)[number]) => (v.happyHourNow ? 0 : v.open.state === "open" ? 1 : v.happyHourSoon ? 2 : 3);
    return list.sort((a, b) =>
      sort === "name" ? a.venue.name.localeCompare(b.venue.name) : sort === "distance" && a.distanceMiles !== null ? a.distanceMiles - (b.distanceMiles ?? 0) : sort === "status" ? score(a) - score(b) || compareRank(a.venue, b.venue) : compareRank(a.venue, b.venue),
    );
  }, [all, filters, specials, query, sort]);

  return (
    <div className="space-y-4">
      <header className="flex items-end justify-between gap-3">
        <div>
          <p className="eyebrow">{data.town.coverageArea} · {venues.length === all.length ? `${all.length} listed` : `${venues.length} of ${all.length}`}</p>
          <h1 className="font-display text-4xl font-semibold">Explore</h1>
        </div>
        <div className="flex rounded-full border border-line bg-surface p-1" role="tablist" aria-label="View">
          {(["list", "map"] as const).map((v) => (
            <button key={v} role="tab" aria-selected={view === v} onClick={() => setView(v)} className={`rounded-full px-4 py-1.5 text-sm font-semibold capitalize ${view === v ? "bg-brand text-brand-ink" : "text-muted"}`}>
              {v}
            </button>
          ))}
        </div>
      </header>
      <SearchBox value={query} onChange={setQuery} placeholder="Search bars on Main Street" />
      <FilterChips active={filters} onToggle={toggle} />

      {view === "map" ? (
        <div className="space-y-3">
          <div className="relative -mx-4 h-[62vh] overflow-hidden border-y border-line sm:mx-0 sm:rounded-3xl sm:border">
            <MapView town={data.town} venues={venues} userLocation={loc.loc} selectedId={selected} onSelect={setSelected} />
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
            <span className="inline-flex items-center gap-1"><span className="h-3 w-3 rounded-full bg-gold" /> Happy hour now</span>
            <span className="inline-flex items-center gap-1"><span className="h-3 w-3 rounded-full bg-forest" /> Open</span>
            <span className="inline-flex items-center gap-1"><span className="h-3 w-3 rounded-full bg-[#6b6d64]" /> Closed / unknown</span>
            <span>♪ live music tonight · ✓ verified business</span>
            {loc.status !== "granted" && (
              <Button size="sm" variant="secondary" onClick={requestLocation}>{loc.status === "locating" ? "Locating…" : "Show my location"}</Button>
            )}
          </div>
          {loc.status === "denied" && <p className="text-xs text-warn">Location permission was denied. The map works without it.</p>}
        </div>
      ) : (
        <>
          <div className="flex items-center gap-2 text-sm">
            <span className="text-muted">Sort:</span>
            <Chip active={sort === "top"} onClick={() => setSort("top")}>Top spots</Chip>
            <Chip active={sort === "status"} onClick={() => setSort("status")}>What&apos;s on</Chip>
            <Chip active={sort === "name"} onClick={() => setSort("name")}>A–Z</Chip>
            <Chip active={sort === "distance"} onClick={() => { if (loc.status !== "granted") requestLocation(); setSort("distance"); }}>Distance</Chip>
          </div>
          {venues.length ? (
            <div className="grid gap-3 sm:grid-cols-2">{venues.map((v) => <VenueCard key={v.venue.id} view={v} />)}</div>
          ) : (
            <EmptyState title="No bars match" body="Clear a filter to see more." />
          )}
          <p className="text-xs text-muted">
            Coverage: every active bar or restaurant bar we could confirm on {data.town.coverageArea} as of the verified dates shown. Missing a spot? Use &ldquo;Report inaccurate info&rdquo; on any listing.
          </p>
        </>
      )}
    </div>
  );
}
