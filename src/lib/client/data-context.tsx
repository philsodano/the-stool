"use client";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { CollegeTown, TownDataset } from "@/lib/types";
import { zonedNow, type ZonedNow } from "@/lib/engine/time";
import { applyOverlay } from "@/lib/overlay";
import { isDemoMode } from "@/lib/config";
import { overlayStore } from "./actions";

interface DataContextValue {
  data: TownDataset;
  towns: CollegeTown[];
  origin: "supabase" | "seed";
  fallbackReason?: string;
  now: ZonedNow;
  /** True when the clock is overridden with ?at= for previews. */
  timeTravel: boolean;
  isDemo: boolean;
}

const Ctx = createContext<DataContextValue | null>(null);

/**
 * Parses ?at=YYYY-MM-DDTHH:MM (town-local) so anyone can preview "Friday 10 PM" etc.
 * The engine only needs local wall-clock fields, so no timezone math is required.
 */
function parseAt(raw: string | null, timezone: string): ZonedNow | null {
  if (!raw) return null;
  // "?at=21:00" means today (in the town's time zone) at 9 PM. Handy for demos.
  const t = /^(\d{2}):(\d{2})$/.exec(raw);
  if (t) raw = `${zonedNow(timezone).date}T${t[1]}:${t[2]}`;
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})$/.exec(raw);
  if (!m) return null;
  const [y, mo, d] = m[1].split("-").map(Number);
  const weekday = new Date(Date.UTC(y, mo - 1, d)).getUTCDay() as ZonedNow["weekday"];
  return { date: m[1], weekday, minutes: Number(m[2]) * 60 + Number(m[3]), timezone };
}

export function DataProvider({
  dataset,
  towns,
  origin,
  fallbackReason,
  serverNow,
  children,
}: {
  dataset: TownDataset;
  towns: CollegeTown[];
  origin: "supabase" | "seed";
  fallbackReason?: string;
  serverNow: string;
  children: ReactNode;
}) {
  const tz = dataset.town.timezone;
  const [now, setNow] = useState<ZonedNow>(() => zonedNow(tz, new Date(serverNow)));
  const [timeTravel, setTimeTravel] = useState(false);

  useEffect(() => {
    const override = parseAt(new URLSearchParams(window.location.search).get("at"), tz);
    if (override) {
      setNow(override);
      setTimeTravel(true);
      return;
    }
    const tick = () => setNow(zonedNow(tz));
    tick();
    const id = window.setInterval(tick, 30_000);
    const onVis = () => document.visibilityState === "visible" && tick();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [tz]);

  const overlay = overlayStore.useStore();
  const data = useMemo(() => (isDemoMode ? applyOverlay(dataset, overlay, now.date) : dataset), [dataset, overlay, now.date]);
  const allTowns = useMemo(() => {
    const extra = isDemoMode ? overlay.towns.filter((t) => !towns.some((x) => x.slug === t.slug)) : [];
    return [...towns, ...extra];
  }, [towns, overlay.towns]);

  const value = useMemo(
    () => ({ data, towns: allTowns, origin, fallbackReason, now, timeTravel, isDemo: isDemoMode }),
    [data, allTowns, origin, fallbackReason, now, timeTravel],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useTown(): DataContextValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useTown must be used inside <DataProvider>");
  return v;
}
