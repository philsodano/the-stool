"use client";
import { FILTERS, type FilterKey } from "@/lib/derive";
import { requestLocation, useUserLocation } from "@/lib/client/location";
import { Chip, inputClass, cx } from "./ui";

export function SearchBox({ value, onChange, placeholder = "Search bars, deals, drinks…" }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div className="relative">
      <svg viewBox="0 0 24 24" className="pointer-events-none absolute top-1/2 left-3 h-5 w-5 -translate-y-1/2 text-muted" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label="Search" className={cx(inputClass.replace("rounded-xl", "rounded-full"), "h-12 pl-10")} />
    </div>
  );
}

export function FilterChips({ active, onToggle, keys }: { active: Set<FilterKey>; onToggle: (k: FilterKey) => void; keys?: FilterKey[] }) {
  const loc = useUserLocation();
  const list = keys ? FILTERS.filter((f) => keys.includes(f.key)) : FILTERS;
  return (
    <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 py-1" role="group" aria-label="Filters">
      {list.map((f) => (
        <Chip
          key={f.key}
          active={active.has(f.key)}
          onClick={() => {
            if (f.key === "nearby" && !active.has("nearby") && loc.status !== "granted") requestLocation();
            onToggle(f.key);
          }}
        >
          {f.key === "nearby" && loc.status === "locating" ? "Locating…" : f.label}
        </Chip>
      ))}
    </div>
  );
}

export function useToggleSet<T>(set: Set<T>, setSet: (s: Set<T>) => void) {
  return (k: T) => {
    const next = new Set(set);
    if (next.has(k)) next.delete(k);
    else next.add(k);
    setSet(next);
  };
}
