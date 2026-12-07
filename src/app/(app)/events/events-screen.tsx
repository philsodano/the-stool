"use client";
import { useMemo, useState } from "react";
import { useTown } from "@/lib/client/data-context";
import { eventOccurrences, weekendRange, type EventOccurrenceView } from "@/lib/derive";
import { addDays, DAY_SHORT, formatDateLong, weekdayOf } from "@/lib/engine/time";
import type { EventKind } from "@/lib/types";
import { EventRow } from "@/components/cards";
import { Card, Chip, EmptyState, cx } from "@/components/ui";

type Tab = "tonight" | "tomorrow" | "weekend" | "upcoming" | "calendar";
const TABS: { key: Tab; label: string }[] = [
  { key: "tonight", label: "Tonight" },
  { key: "tomorrow", label: "Tomorrow" },
  { key: "weekend", label: "This weekend" },
  { key: "upcoming", label: "Upcoming" },
  { key: "calendar", label: "Calendar" },
];
const KINDS: { key: EventKind | "music"; label: string }[] = [
  { key: "music", label: "Live music & DJs" },
  { key: "trivia", label: "Trivia" },
  { key: "bingo", label: "Bingo" },
  { key: "karaoke", label: "Karaoke" },
  { key: "special", label: "Special events" },
];
const MUSIC: EventKind[] = ["live_band", "dj", "acoustic", "open_mic"];

function groupByDate(list: EventOccurrenceView[]) {
  const m = new Map<string, EventOccurrenceView[]>();
  for (const e of list) m.set(e.occurrence.date, [...(m.get(e.occurrence.date) ?? []), e]);
  return [...m.entries()];
}

export function EventsScreen() {
  const { data, now } = useTown();
  const [tab, setTab] = useState<Tab>("tonight");
  const [kind, setKind] = useState<EventKind | "music" | null>(null);
  const [monthOffset, setMonthOffset] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);

  const range = useMemo(() => {
    if (tab === "tonight") return { from: now.date, to: now.date };
    if (tab === "tomorrow") return { from: addDays(now.date, 1), to: addDays(now.date, 1) };
    if (tab === "weekend") return weekendRange(now);
    if (tab === "upcoming") return { from: now.date, to: addDays(now.date, 30) };
    const [y, m] = now.date.split("-").map(Number);
    const first = new Date(Date.UTC(y, m - 1 + monthOffset, 1)).toISOString().slice(0, 10);
    const last = new Date(Date.UTC(y, m + monthOffset, 0)).toISOString().slice(0, 10);
    return { from: first, to: last };
  }, [tab, now, monthOffset]);

  const list = useMemo(
    () =>
      eventOccurrences(data, now, range.from, range.to)
        .filter((e) => (tab === "tonight" ? !e.status || e.status.timing !== "ended" : true))
        .filter((e) => !kind || (kind === "music" ? MUSIC.includes(e.event.kind) : e.event.kind === kind))
        .filter((e) => e.occurrence.date >= now.date),
    [data, now, range, kind, tab],
  );

  return (
    <div className="space-y-5">
      <header>
        <p className="eyebrow">{data.town.name} entertainment calendar</p>
        <h1 className="font-display text-4xl font-semibold">Live music & events</h1>
      </header>
      <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4" role="tablist">
        {TABS.map((t) => (
          <Chip key={t.key} role="tab" aria-selected={tab === t.key} active={tab === t.key} onClick={() => { setTab(t.key); setPicked(null); }}>{t.label}</Chip>
        ))}
      </div>
      <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4" role="group" aria-label="Event type">
        {KINDS.map((k) => (
          <Chip key={k.key} active={kind === k.key} onClick={() => setKind(kind === k.key ? null : k.key)} className="h-8 text-xs">{k.label}</Chip>
        ))}
      </div>

      {tab === "calendar" ? (
        <Calendar from={range.from} to={range.to} list={list} today={now.date} picked={picked} onPick={setPicked} onMonth={(d) => { setMonthOffset((m) => m + d); setPicked(null); }} canGoBack={monthOffset > 0} />
      ) : list.length ? (
        groupByDate(list).map(([date, items]) => (
          <section key={date}>
            <p className="eyebrow mb-1">{date === now.date ? "Today" : formatDateLong(date)}</p>
            <Card className="px-4"><ul className="divide-y divide-line">{items.map((e) => <EventRow key={`${e.event.id}-${date}`} view={e} />)}</ul></Card>
          </section>
        ))
      ) : (
        <EmptyState title="Nothing posted for this window" body="Events appear as soon as a venue publishes them, or when we confirm them from an official source." />
      )}
      <p className="text-xs text-muted">Times marked TBA weren&apos;t published by the venue. Covers and age limits show &ldquo;not posted&rdquo; until a venue confirms them. Bring ID either way.</p>
    </div>
  );
}

function Calendar({ from, to, list, today, picked, onPick, onMonth, canGoBack }: { from: string; to: string; list: EventOccurrenceView[]; today: string; picked: string | null; onPick: (d: string | null) => void; onMonth: (d: number) => void; canGoBack: boolean }) {
  const lead = (weekdayOf(from) + 6) % 7; // Monday-first
  const days: (string | null)[] = [...Array(lead).fill(null)];
  for (let d = from; d <= to; d = addDays(d, 1)) days.push(d);
  const counts = new Map<string, number>();
  for (const e of list) counts.set(e.occurrence.date, (counts.get(e.occurrence.date) ?? 0) + 1);
  const month = new Date(from + "T12:00:00Z").toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
  const pickedList = picked ? list.filter((e) => e.occurrence.date === picked) : [];
  return (
    <div className="space-y-4">
      <Card className="p-4">
        <div className="mb-3 flex items-center justify-between">
          <button onClick={() => onMonth(-1)} disabled={!canGoBack} className="rounded-full px-3 py-1 text-sm font-semibold disabled:opacity-30" aria-label="Previous month">←</button>
          <p className="font-display text-lg font-semibold">{month}</p>
          <button onClick={() => onMonth(1)} className="rounded-full px-3 py-1 text-sm font-semibold" aria-label="Next month">→</button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-xs">
          {[1, 2, 3, 4, 5, 6, 0].map((d) => <div key={d} className="eyebrow py-1">{DAY_SHORT[d]}</div>)}
          {days.map((d, i) =>
            d ? (
              <button
                key={d}
                onClick={() => onPick(d === picked ? null : d)}
                disabled={d < today}
                aria-label={`${formatDateLong(d)}: ${counts.get(d) ?? 0} events`}
                className={cx("aspect-square rounded-xl text-sm", d === picked ? "bg-brand text-brand-ink" : d === today ? "ring-2 ring-accent" : "hover:bg-surface-2", d < today && "opacity-30")}
              >
                <span className="block">{Number(d.slice(8))}</span>
                {(counts.get(d) ?? 0) > 0 && d >= today && <span className={cx("mx-auto mt-0.5 block h-1.5 w-1.5 rounded-full", d === picked ? "bg-gold" : "bg-accent")} />}
              </button>
            ) : (
              <div key={`pad-${i}`} />
            ),
          )}
        </div>
      </Card>
      {picked && (
        <section>
          <p className="eyebrow mb-1">{formatDateLong(picked)}</p>
          {pickedList.length ? <Card className="px-4"><ul className="divide-y divide-line">{pickedList.map((e) => <EventRow key={`${e.event.id}-${picked}`} view={e} />)}</ul></Card> : <EmptyState title="No events this day" />}
        </section>
      )}
    </div>
  );
}
