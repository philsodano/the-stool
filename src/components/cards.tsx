"use client";
import Link from "next/link";
import type { HappyHourView, SpecialView, VenueView, EventOccurrenceView } from "@/lib/derive";
import { formatDays, formatMinutes, formatRange, formatDateShort } from "@/lib/engine/time";
import { Badge, Card, cx } from "./ui";
import { ConfidenceBadge, OpenBadge, TimingBadge } from "./status";
import { SourceNote } from "./source-note";
import { SaveButton } from "./save-button";
import { VenueMonogram } from "./brand";
import { useTown } from "@/lib/client/data-context";

export function Price({ price, priceText, className }: { price: number | null; priceText: string | null; className?: string }) {
  if (price === null && !priceText) return <span className={cx("text-sm text-muted", className)}>Price not posted</span>;
  return (
    <span className={cx("tabular font-display font-semibold", className)}>
      {priceText ?? `$${price!.toFixed(price! % 1 ? 2 : 0)}`}
    </span>
  );
}

function scheduleLabel(s: SpecialView["special"]["schedule"]): string {
  if (s.kind === "unscheduled") return "Days and times not posted";
  if (s.kind === "one_time") return `${formatDateShort(s.date)} · ${formatRange(s.start, s.end)}`;
  const days = formatDays(s.days);
  if (s.allDay) return `${days} · all day`;
  if (!s.start) return `${days} · times not posted`;
  return `${days} · ${formatRange(s.start, s.end, s.end === null)}`;
}

export function SpecialRow({ view, showVenue = true }: { view: SpecialView; showVenue?: boolean }) {
  const { special, venue, status } = view;
  return (
    <li className="flex items-start gap-3 py-3">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <p className="font-semibold">{special.title}</p>
          <ConfidenceBadge confidence={special.meta.confidence} />
        </div>
        {showVenue && (
          <Link href={`/bars/${venue.slug}`} className="text-sm text-muted hover:underline">
            {venue.name}
          </Link>
        )}
        <p className="mt-0.5 text-sm text-muted">{scheduleLabel(special.schedule)}</p>
        {special.description && <p className="mt-0.5 text-sm">{special.description}</p>}
        {special.restrictions && <p className="mt-0.5 text-xs text-muted">{special.restrictions}</p>}
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          <TimingBadge status={status} />
          <SourceNote meta={special.meta} report={{ establishmentId: venue.id, targetType: "special", targetId: special.id, label: `${special.title} at ${venue.name}` }} />
        </div>
      </div>
      <div className="flex max-w-[45%] shrink-0 flex-col items-end gap-2 text-right">
        <Price price={special.price} priceText={special.priceText} className="text-lg" />
        <SaveButton list="savedSpecials" id={special.id} establishmentId={venue.id} label={special.title} icon="bookmark" />
      </div>
    </li>
  );
}

export function HappyHourCard({ view, compact = false }: { view: HappyHourView; compact?: boolean }) {
  const { happyHour, venue, status, items } = view;
  const occ = status.occurrence;
  return (
    <Card className={cx("flex flex-col p-4", status.timing === "active" && status.live && "border-gold/60")}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link href={`/bars/${venue.slug}`} className="font-display text-lg leading-tight font-semibold hover:underline">
            {venue.name}
          </Link>
          <p className="text-sm text-muted">
            {happyHour.title} · {formatDays(happyHour.schedule.days)} · {occ?.start != null ? formatRange(happyHour.schedule.start, happyHour.schedule.end, occ.untilClose) : formatRange(happyHour.schedule.start, happyHour.schedule.end, true)}
          </p>
        </div>
        <TimingBadge status={status} kind="happy_hour" />
      </div>
      {happyHour.menuOnly && <p className="mt-1"><Badge tone="neutral">Happy hour menu · discounts not stated</Badge></p>}
      {status.timing === "active" && "minutesAway" in status && status.minutesAway != null && (
        <p className="mt-1 text-sm font-semibold text-live">Ends {occ?.end != null ? formatMinutes(occ.end) : "at close"} · {status.minutesAway} min left</p>
      )}
      {happyHour.meta.note && <p className="mt-2 rounded-lg bg-warn/10 px-2.5 py-1.5 text-xs text-warn">{happyHour.meta.note}</p>}
      {!compact && items.length > 0 && happyHour.notes && <p className="mt-2 text-xs text-muted">{happyHour.notes}</p>}
      {!compact && items.length > 0 && (
        <ul className="mt-3 divide-y divide-line border-t border-line">
          {items.map((s) => (
            <li key={s.id} className="flex items-baseline justify-between gap-3 py-1.5 text-sm">
              <span>
                {s.title}
                {s.meta.confidence !== "confirmed" && <span className="ml-1 text-xs text-warn">(unconfirmed)</span>}
              </span>
              <Price price={s.price} priceText={s.priceText} />
            </li>
          ))}
        </ul>
      )}
      {!compact && items.length === 0 && <PricesNotListed meta={happyHour.meta} className="mt-2" />}
      {compact && items.length > 0 && <p className="mt-2 text-sm text-muted">{items.length} {happyHour.menuOnly ? "menu item" : "deal"}{items.length === 1 ? "" : "s"}{items.some((i) => i.price !== null) ? ` from $${Math.min(...items.filter((i) => i.price !== null).map((i) => i.price!))}` : ""}</p>}
      <SourceNote className="mt-auto pt-3" meta={happyHour.meta} report={{ establishmentId: venue.id, targetType: "happy_hour", targetId: happyHour.id, label: `${happyHour.title} at ${venue.name}` }} />
    </Card>
  );
}

export function VenueCard({ view }: { view: VenueView }) {
  const { venue, open } = view;
  return (
    <Card className="flex gap-3 p-3">
      <VenueMonogram name={venue.name} className="h-16 w-16 shrink-0" />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Link href={`/bars/${venue.slug}`} className="font-display text-lg leading-tight font-semibold hover:underline">
              {venue.name}
            </Link>
            {venue.verifiedBusiness && <VerifiedCheck className="ml-1 inline-block align-[-2px]" />}
            <p className="truncate text-sm text-muted">
              {venue.address.split(",")[0]}
              {view.distanceMiles !== null ? ` · ${view.distanceMiles.toFixed(2)} mi` : ""}
            </p>
          </div>
          <SaveButton list="favorites" id={venue.id} establishmentId={venue.id} label={venue.name} />
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {venue.sponsored && <Badge tone="neutral">Sponsored</Badge>}
          <OpenBadge status={open} />
          {view.happyHourNow && <Badge tone="gold" dot>Happy hour now</Badge>}
          {!view.happyHourNow && view.happyHourMaybe && <Badge tone="warn">Happy hour? verify</Badge>}
          {view.happyHourSoon && <Badge tone="brand">HH starts soon</Badge>}
          {view.liveMusicTonight && <Badge tone="neutral">Live music tonight</Badge>}
        </div>
        <p className="mt-1.5 text-xs text-muted">
          {open.label}
          {view.specialsToday > 0 ? ` · ${view.specialsToday} deal${view.specialsToday === 1 ? "" : "s"} left today` : ""}
        </p>
        <VenueTraits venue={venue} className="mt-2" />
      </div>
    </Card>
  );
}

/** Outdoor seating, sports bar, live music and vibe tags. Unknown features are simply not shown. */
export function VenueTraits({ venue, className, max = 4 }: { venue: VenueView["venue"]; className?: string; max?: number }) {
  const f = venue.features;
  const facts = [
    f.outdoorSeating === true && "Outdoor seating",
    f.sportsBar === true && "Sports bar",
    f.liveMusic === true && "Live music",
  ].filter(Boolean) as string[];
  const vibe = venue.atmosphere.filter((a) => !facts.some((x) => x.toLowerCase() === a.toLowerCase())).slice(0, max);
  if (!facts.length && !vibe.length) return null;
  return (
    <div className={cx("flex flex-wrap gap-1", className)}>
      {facts.map((x) => <span key={x} className="rounded-full bg-forest/10 px-2 py-0.5 text-[11px] font-semibold text-forest dark:bg-cream/10 dark:text-cream">{x}</span>)}
      {vibe.map((a) => <span key={a} className="rounded-full border border-line px-2 py-0.5 text-[11px] text-muted">{a}</span>)}
    </div>
  );
}

export function VerifiedCheck({ className }: { className?: string }) {
  return (
    <span title="Verified business: ownership confirmed by The Stool" className={className}>
      <svg viewBox="0 0 24 24" className="h-4 w-4 text-gold" aria-label="Verified business">
        <path fill="currentColor" d="M12 2l2.4 2.1 3.2-.3.9 3.1 2.8 1.6-1.1 3 1.1 3-2.8 1.6-.9 3.1-3.2-.3L12 22l-2.4-2.1-3.2.3-.9-3.1-2.8-1.6 1.1-3-1.1-3 2.8-1.6.9-3.1 3.2.3z" />
        <path d="M8 12.5l2.6 2.5L16 9.5" fill="none" stroke="var(--charcoal-950)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

const EVENT_LABEL: Record<string, string> = {
  live_band: "Live music",
  dj: "DJ",
  acoustic: "Acoustic",
  open_mic: "Open mic",
  karaoke: "Karaoke",
  trivia: "Trivia",
  bingo: "Bingo",
  game_day: "Game day",
  themed: "Theme night",
  special: "Special event",
};

export function EventRow({ view, showDate = false, showVenue = true }: { view: EventOccurrenceView; showDate?: boolean; showVenue?: boolean }) {
  const { event, venue, occurrence, status } = view;
  const { now } = useTown();
  return (
    <li className="flex gap-3 py-3">
      <div className="w-16 shrink-0 text-center">
        <p className="eyebrow">{showDate ? formatDateShort(occurrence.date).split(",")[0] : EVENT_LABEL[event.kind]}</p>
        <p className="tabular font-display text-lg leading-tight font-semibold">{occurrence.start !== null ? formatMinutes(occurrence.start).replace(" ", " ") : "TBA"}</p>
        {showDate && <p className="text-xs text-muted">{formatDateShort(occurrence.date).split(", ")[1]}</p>}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-semibold">{event.title}</p>
          {showDate && <Badge tone="neutral">{EVENT_LABEL[event.kind]}</Badge>}
          <ConfidenceBadge confidence={event.meta.confidence} />
          {status && status.timing === "active" && <TimingBadge status={status} kind="event" />}
        </div>
        {showVenue && (
          <Link href={`/bars/${venue.slug}`} className="text-sm text-muted hover:underline">
            {venue.name}
          </Link>
        )}
        {event.performer && <p className="text-sm">{event.performer}</p>}
        {event.description && <p className="text-sm text-muted">{event.description}</p>}
        <p className="mt-0.5 text-xs text-muted">
          Cover: {event.coverCharge !== null ? `$${event.coverCharge}` : (event.coverText ?? "not posted")} · Ages: {event.ageRestriction ?? "not posted"}
          {occurrence.date !== now.date && !showDate ? ` · ${formatDateShort(occurrence.date)}` : ""}
        </p>
        <SourceNote className="mt-1" meta={event.meta} report={{ establishmentId: venue.id, targetType: "event", targetId: event.id, label: `${event.title} at ${venue.name}` }} />
      </div>
      <SaveButton list="savedEvents" id={`${event.id}@${occurrence.date}`} establishmentId={venue.id} label={event.title} icon="bookmark" />
    </li>
  );
}

/** "Prices not listed · See menu ↗", linking to the item's first source. */
export function PricesNotListed({ meta, className }: { meta: { sourceIds: string[] }; className?: string }) {
  const { data } = useTown();
  const src = meta.sourceIds.map((id) => data.sources.find((x) => x.id === id)).find(Boolean);
  return (
    <p className={cx("text-sm text-muted", className)}>
      Prices not listed
      {src && (
        <>
          {" · "}
          <a href={src.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-accent underline-offset-2 hover:underline">See menu ↗</a>
        </>
      )}
    </p>
  );
}
