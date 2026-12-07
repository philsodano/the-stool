"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useTown } from "@/lib/client/data-context";
import { addAnnouncement, addException, archiveItem, overlayStore, saveEvent, saveHours, saveSpecial, updateProfile } from "@/lib/client/actions";
import { getBrowserSupabase } from "@/lib/supabase/client";
import { newId } from "@/lib/overlay";
import { specialViews, happyHourViews, eventOccurrences } from "@/lib/derive";
import { addDays, DAY_SHORT, formatDays, formatRange } from "@/lib/engine/time";
import type { DealType, Establishment, EventKind, SpecialCategory, TimeWindow, Weekday } from "@/lib/types";
import { Badge, Button, ButtonLink, Card, Chip, EmptyState, Field, SectionHeader, inputClass, cx } from "@/components/ui";
import { Price } from "@/components/cards";
import { TimingBadge } from "@/components/status";

type Tab = "post" | "specials" | "events" | "hours" | "profile" | "analytics";
const TABS: { key: Tab; label: string }[] = [
  { key: "post", label: "Quick post" },
  { key: "specials", label: "Specials" },
  { key: "events", label: "Events" },
  { key: "hours", label: "Hours & closures" },
  { key: "profile", label: "Profile" },
  { key: "analytics", label: "Analytics" },
];

function useManagedVenues(): { venues: Establishment[]; loading: boolean } {
  const { data, isDemo } = useTown();
  const memberships = overlayStore.useStore((o) => o.memberships);
  const [ids, setIds] = useState<string[] | null>(isDemo ? null : null);
  useEffect(() => {
    const sb = getBrowserSupabase();
    if (!sb) return;
    void (async () => {
      const { data: u } = await sb.auth.getUser();
      if (!u.user) return setIds([]);
      const { data: rows } = await sb.from("establishment_members").select("establishment_id").eq("user_id", u.user.id);
      setIds((rows ?? []).map((r) => r.establishment_id as string));
    })();
  }, []);
  const list = isDemo ? memberships : (ids ?? []);
  return { venues: data.establishments.filter((e) => list.includes(e.id)), loading: !isDemo && ids === null };
}

export function Dashboard() {
  const { venues, loading } = useManagedVenues();
  const [venueId, setVenueId] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("post");
  const venue = venues.find((v) => v.id === venueId) ?? venues[0];

  if (loading) return <p className="text-muted">Loading your venues…</p>;
  if (!venue)
    return (
      <EmptyState
        title="No verified venues on this account yet"
        body="Claim your bar first. Once an admin approves the claim, the dashboard unlocks."
        action={<ButtonLink href="/business/onboarding">Claim your bar</ButtonLink>}
      />
    );

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Dashboard</p>
          <h1 className="font-display text-3xl font-semibold">{venue.name}</h1>
          <Link href={`/bars/${venue.slug}`} className="text-sm text-accent underline">View public listing ↗</Link>
        </div>
        {venues.length > 1 && (
          <select className={cx(inputClass, "w-auto")} value={venue.id} onChange={(e) => setVenueId(e.target.value)} aria-label="Venue">
            {venues.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
          </select>
        )}
      </header>
      <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4" role="tablist">
        {TABS.map((t) => <Chip key={t.key} role="tab" aria-selected={tab === t.key} active={tab === t.key} onClick={() => setTab(t.key)}>{t.label}</Chip>)}
      </div>
      {tab === "post" && <QuickPost venue={venue} onDone={() => setTab("specials")} />}
      {tab === "specials" && <SpecialsManager venue={venue} />}
      {tab === "events" && <EventsManager venue={venue} />}
      {tab === "hours" && <HoursManager venue={venue} />}
      {tab === "profile" && <ProfileManager venue={venue} />}
      {tab === "analytics" && <Analytics venue={venue} />}
    </div>
  );
}

// ---------------------------------------------------------------------------
const TEMPLATES: { key: string; label: string; category: SpecialCategory; deal: DealType[]; title: string }[] = [
  { key: "drink", label: "Drink special", category: "daily", deal: ["beer"], title: "" },
  { key: "cocktail", label: "Cocktail", category: "daily", deal: ["cocktail"], title: "" },
  { key: "food", label: "Food deal", category: "food", deal: ["food"], title: "" },
  { key: "late", label: "Late night", category: "late_night", deal: ["beer"], title: "" },
  { key: "gameday", label: "Game day", category: "game_day", deal: ["beer", "food"], title: "Game day special" },
];

function DayPicker({ days, onChange }: { days: Weekday[]; onChange: (d: Weekday[]) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Days">
      {([1, 2, 3, 4, 5, 6, 0] as Weekday[]).map((d) => (
        <Chip key={d} active={days.includes(d)} className="h-8 px-3 text-xs" onClick={() => onChange(days.includes(d) ? days.filter((x) => x !== d) : [...days, d])}>{DAY_SHORT[d]}</Chip>
      ))}
    </div>
  );
}

function useRefreshAfterWrite() {
  const router = useRouter();
  const { isDemo } = useTown();
  return () => { if (!isDemo) router.refresh(); };
}

function QuickPost({ venue, onDone }: { venue: Establishment; onDone: () => void }) {
  const { now } = useTown();
  const refresh = useRefreshAfterWrite();
  const [tpl, setTpl] = useState(TEMPLATES[0]);
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [priceText, setPriceText] = useState("");
  const [days, setDays] = useState<Weekday[]>([now.weekday]);
  const [start, setStart] = useState("17:00");
  const [end, setEnd] = useState("20:00");
  const [recurring, setRecurring] = useState(false);
  const [restrictions, setRestrictions] = useState("");
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [err, setErr] = useState("");
  const priceNum = price.trim() === "" ? null : Number(price);
  const valid = title.trim().length >= 2 && days.length > 0 && (priceNum === null || (Number.isFinite(priceNum) && priceNum >= 0 && priceNum < 1000)) && (priceNum !== null || priceText.trim().length > 0);

  async function publish() {
    setState("saving");
    try {
      await saveSpecial({
        id: newId("sp"),
        establishmentId: venue.id,
        title: title.trim(),
        category: tpl.category,
        dealTypes: tpl.deal,
        price: priceNum,
        priceText: priceText.trim() || null,
        restrictions: restrictions.trim() || null,
        schedule: recurring ? { kind: "recurring", days, start, end } : { kind: "one_time", date: now.date, start, end },
        validFrom: null,
        validUntil: null,
        meta: { sourceIds: [], verifiedAt: now.date, confidence: "confirmed", note: "Posted by the verified business." },
      });
      refresh();
      setState("saved");
      setTitle(""); setPrice(""); setPriceText(""); setRestrictions("");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed"); setState("error");
    }
  }

  return (
    <Card className="space-y-4 p-5">
      <div>
        <p className="font-semibold">What are you running?</p>
        <div className="mt-2 flex flex-wrap gap-2">{TEMPLATES.map((t) => <Chip key={t.key} active={tpl.key === t.key} onClick={() => { setTpl(t); if (t.title) setTitle(t.title); }}>{t.label}</Chip>)}</div>
      </div>
      <Field label="Title"><input className={inputClass} value={title} onChange={(e) => setTitle(e.target.value.slice(0, 140))} placeholder="e.g. $4 Yuengling pints" autoFocus /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Price ($)"><input className={inputClass} inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d.]/g, ""))} placeholder="4" /></Field>
        <Field label="…or wording" hint="e.g. ½ price, $1 off"><input className={inputClass} value={priceText} onChange={(e) => setPriceText(e.target.value.slice(0, 60))} /></Field>
      </div>
      <div className="flex gap-2">
        <Chip active={!recurring} onClick={() => setRecurring(false)}>Today only</Chip>
        <Chip active={recurring} onClick={() => setRecurring(true)}>Every week</Chip>
      </div>
      {recurring && <DayPicker days={days} onChange={setDays} />}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Starts"><input type="time" className={inputClass} value={start} onChange={(e) => setStart(e.target.value)} /></Field>
        <Field label="Ends" hint="Earlier than start = past midnight"><input type="time" className={inputClass} value={end} onChange={(e) => setEnd(e.target.value)} /></Field>
      </div>
      <Field label="Restrictions (optional)"><input className={inputClass} value={restrictions} onChange={(e) => setRestrictions(e.target.value.slice(0, 300))} placeholder="Dine-in only, bar area only…" /></Field>
      {state === "saved" && <p className="rounded-xl bg-live/10 p-3 text-sm text-live">Published. It&apos;s live on your listing and in Specials now. <button className="underline" onClick={onDone}>See all specials</button></p>}
      {state === "error" && <p className="text-sm text-danger">{err}</p>}
      <Button size="lg" className="w-full" disabled={!valid || state === "saving"} onClick={publish}>{state === "saving" ? "Publishing…" : "Publish now"}</Button>
      <p className="text-xs text-muted">Posts must be accurate and comply with Delaware alcohol rules. No drinking games or volume challenges.</p>
    </Card>
  );
}

function SpecialsManager({ venue }: { venue: Establishment }) {
  const { data, now } = useTown();
  const refresh = useRefreshAfterWrite();
  const specials = useMemo(() => specialViews(data, now).filter((s) => s.venue.id === venue.id), [data, now, venue.id]);
  const hhs = useMemo(() => happyHourViews(data, now).filter((h) => h.venue.id === venue.id), [data, now, venue.id]);
  return (
    <div className="space-y-6">
      <section>
        <SectionHeader title="Happy hours" />
        {hhs.length ? hhs.map((h) => (
          <Card key={h.happyHour.id} className="mb-2 flex items-center justify-between p-4">
            <div><p className="font-semibold">{h.happyHour.title}</p><p className="text-sm text-muted">{formatDays(h.happyHour.schedule.days)} · {formatRange(h.happyHour.schedule.start, h.happyHour.schedule.end, true)} · {h.items.length} items</p></div>
            <TimingBadge status={h.status} kind="happy_hour" />
          </Card>
        )) : <EmptyState title="No happy hour listed" />}
      </section>
      <section>
        <SectionHeader title="Specials" eyebrow={`${specials.length} active`} />
        <Card className="divide-y divide-line">
          {specials.map((s) => (
            <div key={s.special.id} className="flex items-center gap-3 p-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{s.special.title}</p>
                <p className="text-xs text-muted">{s.special.schedule.kind === "recurring" ? formatDays(s.special.schedule.days) : s.special.schedule.kind === "one_time" ? s.special.schedule.date : "No schedule"} {s.special.meta.confidence !== "confirmed" && <Badge tone="warn" className="ml-1">{s.special.meta.confidence}</Badge>}</p>
              </div>
              <Price price={s.special.price} priceText={s.special.priceText} />
              <Button size="sm" variant="secondary" onClick={async () => { if (confirm(`Remove "${s.special.title}"?`)) { await archiveItem("specials", s.special.id); refresh(); } }}>Remove</Button>
            </div>
          ))}
        </Card>
        <p className="mt-2 text-xs text-muted">Seeing an unconfirmed or wrong item from our research? Post the correct version; verified-business posts are treated as the primary source.</p>
      </section>
    </div>
  );
}

const EVENT_KINDS: [EventKind, string][] = [["live_band", "Live band"], ["dj", "DJ"], ["acoustic", "Acoustic"], ["open_mic", "Open mic"], ["karaoke", "Karaoke"], ["trivia", "Trivia"], ["bingo", "Bingo"], ["game_day", "Game day"], ["themed", "Theme night"], ["special", "Special event"]];

function EventsManager({ venue }: { venue: Establishment }) {
  const { data, now } = useTown();
  const refresh = useRefreshAfterWrite();
  const [f, setF] = useState({ title: "", kind: "live_band" as EventKind, performer: "", date: now.date, start: "21:00", end: "", cover: "", age: "21+", description: "" });
  const [saved, setSaved] = useState(false);
  const upcoming = useMemo(() => eventOccurrences(data, now, now.date, addDays(now.date, 30)).filter((e) => e.venue.id === venue.id), [data, now, venue.id]);
  const coverNum = f.cover.trim() === "" ? null : Number(f.cover);
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="space-y-3 p-5">
        <p className="font-semibold">Announce an event</p>
        <Field label="Title"><input className={inputClass} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value.slice(0, 140) })} placeholder="e.g. The Blue Hens Band" /></Field>
        <Field label="Type"><select className={inputClass} value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as EventKind })}>{EVENT_KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
        <Field label="Performer (optional)"><input className={inputClass} value={f.performer} onChange={(e) => setF({ ...f, performer: e.target.value })} /></Field>
        <div className="grid grid-cols-3 gap-2">
          <Field label="Date"><input type="date" min={now.date} className={inputClass} value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
          <Field label="Start"><input type="time" className={inputClass} value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} /></Field>
          <Field label="End"><input type="time" className={inputClass} value={f.end} onChange={(e) => setF({ ...f, end: e.target.value })} /></Field>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Cover ($, blank = none posted)"><input className={inputClass} inputMode="decimal" value={f.cover} onChange={(e) => setF({ ...f, cover: e.target.value.replace(/[^\d.]/g, "") })} /></Field>
          <Field label="Ages"><input className={inputClass} value={f.age} onChange={(e) => setF({ ...f, age: e.target.value.slice(0, 40) })} /></Field>
        </div>
        <Field label="Description (optional)"><textarea rows={2} className={inputClass} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value.slice(0, 1000) })} /></Field>
        {saved && <p className="text-sm text-live">Event published.</p>}
        <Button
          disabled={f.title.trim().length < 2 || !f.date || f.date < now.date}
          onClick={async () => {
            await saveEvent({ id: newId("ev"), establishmentId: venue.id, title: f.title.trim(), kind: f.kind, performer: f.performer || null, description: f.description || null, schedule: { kind: "one_time", date: f.date, start: f.start || null, end: f.end || null }, coverCharge: coverNum, coverText: coverNum === null ? null : null, ageRestriction: f.age || null, imageUrl: null, meta: { sourceIds: [], verifiedAt: now.date, confidence: "confirmed", note: "Posted by the verified business." } });
            refresh(); setSaved(true); setF({ ...f, title: "", performer: "", description: "" });
          }}
        >
          Publish event
        </Button>
        <p className="text-xs text-muted">Promotional images need storage configured (Supabase Storage); see setup notes.</p>
      </Card>
      <section>
        <SectionHeader title="Next 30 days" />
        {upcoming.length ? (
          <Card className="divide-y divide-line">
            {upcoming.map((e) => (
              <div key={`${e.event.id}-${e.occurrence.date}`} className="flex items-center justify-between gap-3 p-3 text-sm">
                <span><span className="font-semibold">{e.event.title}</span><span className="block text-muted">{e.occurrence.date}{e.event.schedule.kind === "recurring" ? " (weekly)" : ""}</span></span>
                <Button size="sm" variant="secondary" onClick={async () => { if (confirm(`Remove "${e.event.title}"${e.event.schedule.kind === "recurring" ? " (all weeks)" : ""}?`)) { await archiveItem("events", e.event.id); refresh(); } }}>Remove</Button>
              </div>
            ))}
          </Card>
        ) : <EmptyState title="No upcoming events" />}
      </section>
    </div>
  );
}

function HoursManager({ venue }: { venue: Establishment }) {
  const { now } = useTown();
  const refresh = useRefreshAfterWrite();
  const order: Weekday[] = [1, 2, 3, 4, 5, 6, 0];
  const init = () => Object.fromEntries(order.map((d) => {
    const ws = venue.hours.windows.filter((w) => w.day === d);
    return [d, ws.length ? { closed: false, open: ws[0].open, close: ws.at(-1)!.close } : { closed: true, open: "16:00", close: "01:00" }];
  })) as Record<Weekday, { closed: boolean; open: string; close: string }>;
  const [rows, setRows] = useState(init);
  const [savedHours, setSavedHours] = useState(false);
  const [x, setX] = useState({ date: now.date, endDate: now.date, type: "closed" as "closed" | "modified_hours", open: "16:00", close: "22:00", label: "" });
  const [savedX, setSavedX] = useState(false);
  const [ann, setAnn] = useState({ title: "", body: "" });

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="space-y-3 p-5">
        <p className="font-semibold">Weekly hours</p>
        {order.map((d) => (
          <div key={d} className="grid grid-cols-[3rem_auto_1fr_1fr] items-center gap-2 text-sm">
            <span className="font-semibold">{DAY_SHORT[d]}</span>
            <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={rows[d].closed} onChange={(e) => setRows({ ...rows, [d]: { ...rows[d], closed: e.target.checked } })} /> Closed</label>
            <input type="time" aria-label={`${DAY_SHORT[d]} open`} disabled={rows[d].closed} className={inputClass} value={rows[d].open} onChange={(e) => setRows({ ...rows, [d]: { ...rows[d], open: e.target.value } })} />
            <input type="time" aria-label={`${DAY_SHORT[d]} close`} disabled={rows[d].closed} className={inputClass} value={rows[d].close} onChange={(e) => setRows({ ...rows, [d]: { ...rows[d], close: e.target.value } })} />
          </div>
        ))}
        <p className="text-xs text-muted">A closing time earlier than opening means after midnight (e.g. 4 PM – 1 AM).</p>
        {savedHours && <p className="text-sm text-live">Hours updated.</p>}
        <Button onClick={async () => {
          const windows: TimeWindow[] = order.filter((d) => !rows[d].closed).map((d) => ({ day: d, open: rows[d].open, close: rows[d].close }));
          await saveHours(venue.id, windows); refresh(); setSavedHours(true);
        }}>Save weekly hours</Button>
      </Card>
      <div className="space-y-6">
        <Card className="space-y-3 p-5">
          <p className="font-semibold">Closure or special hours</p>
          <div className="flex gap-2"><Chip active={x.type === "closed"} onClick={() => setX({ ...x, type: "closed" })}>Closed</Chip><Chip active={x.type === "modified_hours"} onClick={() => setX({ ...x, type: "modified_hours" })}>Different hours</Chip></div>
          <div className="grid grid-cols-2 gap-2">
            <Field label="From"><input type="date" min={now.date} className={inputClass} value={x.date} onChange={(e) => setX({ ...x, date: e.target.value, endDate: e.target.value > x.endDate ? e.target.value : x.endDate })} /></Field>
            <Field label="Through"><input type="date" min={x.date} className={inputClass} value={x.endDate} onChange={(e) => setX({ ...x, endDate: e.target.value })} /></Field>
          </div>
          {x.type === "modified_hours" && (
            <div className="grid grid-cols-2 gap-2">
              <Field label="Open"><input type="time" className={inputClass} value={x.open} onChange={(e) => setX({ ...x, open: e.target.value })} /></Field>
              <Field label="Close"><input type="time" className={inputClass} value={x.close} onChange={(e) => setX({ ...x, close: e.target.value })} /></Field>
            </div>
          )}
          <Field label="Note shown to customers"><input className={inputClass} value={x.label} onChange={(e) => setX({ ...x, label: e.target.value.slice(0, 120) })} placeholder="e.g. Closed for a private event" /></Field>
          {savedX && <p className="text-sm text-live">Schedule change posted. Specials during this time now show as unavailable.</p>}
          <Button disabled={!x.label.trim() || x.endDate < x.date} onClick={async () => {
            await addException(venue.id, { id: newId("exc"), startDate: x.date, endDate: x.endDate, type: x.type, ...(x.type === "modified_hours" ? { windows: [{ open: x.open, close: x.close }] } : {}), label: x.label.trim(), meta: { sourceIds: [], verifiedAt: now.date, confidence: "confirmed" } });
            refresh(); setSavedX(true);
          }}>Post schedule change</Button>
        </Card>
        <Card className="space-y-3 p-5">
          <p className="font-semibold">Announcement</p>
          <Field label="Headline"><input className={inputClass} value={ann.title} onChange={(e) => setAnn({ ...ann, title: e.target.value.slice(0, 120) })} /></Field>
          <Field label="Details"><textarea rows={2} className={inputClass} value={ann.body} onChange={(e) => setAnn({ ...ann, body: e.target.value.slice(0, 1000) })} /></Field>
          <Button disabled={ann.title.trim().length < 3} onClick={async () => {
            await addAnnouncement(venue.id, { id: newId("ann"), title: ann.title.trim(), body: ann.body.trim(), postedAt: now.date, expiresAt: addDays(now.date, 30), meta: { sourceIds: [], verifiedAt: now.date, confidence: "confirmed" } });
            refresh(); setAnn({ title: "", body: "" });
          }}>Post announcement</Button>
        </Card>
      </div>
    </div>
  );
}

function ProfileManager({ venue }: { venue: Establishment }) {
  const refresh = useRefreshAfterWrite();
  const [f, setF] = useState({ description: venue.description, phone: venue.phone ?? "", website: venue.website ?? "", entryPolicy: venue.entryPolicy.text ?? "", atmosphere: venue.atmosphere.join(", ") });
  const [saved, setSaved] = useState(false);
  const websiteOk = !f.website || /^https?:\/\/\S+\.\S+/.test(f.website);
  return (
    <Card className="space-y-3 p-5">
      <Field label="Description"><textarea rows={4} className={inputClass} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value.slice(0, 600) })} /></Field>
      <Field label="Atmosphere tags (comma-separated)"><input className={inputClass} value={f.atmosphere} onChange={(e) => setF({ ...f, atmosphere: e.target.value })} /></Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Phone"><input className={inputClass} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value.slice(0, 30) })} /></Field>
        <Field label="Website / menu link"><input className={inputClass} value={f.website} onChange={(e) => setF({ ...f, website: e.target.value.trim() })} /></Field>
      </div>
      <Field label="Age & entry policy" hint="e.g. 21+ after 10 PM; valid ID required"><input className={inputClass} value={f.entryPolicy} onChange={(e) => setF({ ...f, entryPolicy: e.target.value.slice(0, 200) })} /></Field>
      <div className="rounded-xl border border-dashed border-line p-3 text-sm text-muted">Photos & logo upload: requires Supabase Storage (not configured in this build).</div>
      {!websiteOk && <p className="text-sm text-danger">Website must start with http:// or https://</p>}
      {saved && <p className="text-sm text-live">Profile saved.</p>}
      <Button disabled={!websiteOk} onClick={async () => {
        await updateProfile(venue.id, { description: f.description, phone: f.phone || null, website: f.website || null, entryPolicy: f.entryPolicy || null, atmosphere: f.atmosphere.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 8) });
        refresh(); setSaved(true);
      }}>Save profile</Button>
    </Card>
  );
}

const METRICS: [string, string][] = [["profile_view", "Profile views"], ["directions_click", "Directions taps"], ["website_click", "Website taps"], ["favorite_add", "New favorites"]];

function Analytics({ venue }: { venue: Establishment }) {
  const { isDemo } = useTown();
  const local = overlayStore.useStore((o) => o.analytics[venue.id] ?? {});
  const [remote, setRemote] = useState<Record<string, number> | null>(null);
  useEffect(() => {
    const sb = getBrowserSupabase();
    if (!sb) return;
    void (async () => {
      const since = new Date(Date.now() - 30 * 86400_000).toISOString();
      const out: Record<string, number> = {};
      for (const [k] of METRICS) {
        const { count } = await sb.from("analytics_events").select("id", { count: "exact", head: true }).eq("establishment_id", venue.id).eq("name", k).gte("occurred_at", since);
        out[k] = count ?? 0;
      }
      setRemote(out);
    })();
  }, [venue.id]);
  const counts = isDemo ? local : (remote ?? {});
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">{isDemo ? "Demo mode counts only views from this browser. With a database connected, this shows all visitors over the last 30 days." : "Last 30 days, all visitors. Anonymous counts only."}</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {METRICS.map(([k, l]) => (
          <Card key={k} className="p-4"><p className="tabular font-display text-3xl font-semibold">{counts[k] ?? 0}</p><p className="text-sm text-muted">{l}</p></Card>
        ))}
      </div>
    </div>
  );
}
