"use client";
import Link from "next/link";
import { useEffect, useMemo } from "react";
import { useTown } from "@/lib/client/data-context";
import { track } from "@/lib/client/actions";
import { useLastTab } from "@/lib/client/last-tab";
import { eventOccurrences, happyHourViews, specialViews, venueViews, isOnDay } from "@/lib/derive";
import { hoursForDate, openStatus } from "@/lib/engine/engine";
import { addDays, DAY_NAMES, formatDateShort, formatDays, formatMinutes, weekdayOf } from "@/lib/engine/time";
import type { Weekday } from "@/lib/types";
import { VenueMonogram } from "@/components/brand";
import { EventRow, HappyHourCard, SpecialRow, VerifiedCheck } from "@/components/cards";
import { ConfidenceBadge, OpenBadge } from "@/components/status";
import { SourceNote } from "@/components/source-note";
import { SaveButton } from "@/components/save-button";
import { ReportButton } from "@/components/report";
import { walkingDirectionsUrl } from "@/components/map-view";
import { Badge, ButtonLink, Card, EmptyState, SectionHeader, cx } from "@/components/ui";

const tri = (v: boolean | null, yes: string, no: string) => (v === null ? "Not published" : v ? yes : no);

export function BarScreen({ slug }: { slug: string }) {
  const { data, now } = useTown();
  const venue = data.establishments.find((e) => e.slug === slug);
  const back = useLastTab();
  useEffect(() => {
    if (venue) track(venue.id, "profile_view");
  }, [venue?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const view = useMemo(() => (venue ? venueViews(data, now).find((v) => v.venue.id === venue.id) : undefined), [data, now, venue]);
  const hh = useMemo(() => happyHourViews(data, now).filter((h) => h.venue.id === venue?.id), [data, now, venue]);
  const week = useMemo(() => {
    if (!venue) return [];
    return Array.from({ length: 7 }, (_, i) => {
      const date = addDays(now.date, i);
      return { date, items: specialViews(data, now, date).filter((s) => s.venue.id === venue.id && !s.special.happyHourId && isOnDay(s.status)) };
    });
  }, [data, now, venue]);
  const events = useMemo(() => (venue ? eventOccurrences(data, now, now.date, addDays(now.date, 30)).filter((e) => e.venue.id === venue.id) : []), [data, now, venue]);
  const unscheduled = useMemo(() => specialViews(data, now).filter((s) => s.venue.id === venue?.id && s.status.timing === "unscheduled"), [data, now, venue]);

  if (!venue || !view) {
    return <EmptyState title="Bar not found" body="It may be in a different college town or no longer listed." action={<ButtonLink href="/explore">Back to Explore</ButtonLink>} />;
  }

  const status = openStatus(venue, now);
  const upcomingExceptions = venue.exceptions.filter((x) => x.endDate >= now.date).sort((a, b) => a.startDate.localeCompare(b.startDate));
  const dayOrder: Weekday[] = [1, 2, 3, 4, 5, 6, 0];
  const nextDateFor = (wd: Weekday) => {
    for (let i = 0; i < 7; i++) {
      const d = addDays(now.date, i);
      if (weekdayOf(d) === wd) return d;
    }
    return now.date;
  };

  return (
    <article className="space-y-8">
      <header className="space-y-4">
        <Link href={back.href} className="text-sm font-semibold text-muted hover:text-ink">← {back.label}</Link>
        <div className="flex items-start gap-4">
          {venue.logoUrl ? <img src={venue.logoUrl} alt="" className="h-20 w-20 rounded-2xl object-cover" /> : <VenueMonogram name={venue.name} className="h-20 w-20 shrink-0" />}
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-3xl leading-tight font-semibold sm:text-4xl">
              {venue.name} {venue.verifiedBusiness && <VerifiedCheck className="inline-block align-middle" />}
            </h1>
            <p className="text-muted">{venue.address}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <OpenBadge status={status} />
              {view.happyHourNow && <Badge tone="gold" dot>Happy hour now</Badge>}
              {view.happyHourMaybe && <Badge tone="warn">Happy hour? sources disagree</Badge>}
              {view.happyHourSoon && <Badge tone="brand">Happy hour starts soon</Badge>}
              {view.liveMusicTonight && <Badge tone="neutral">Live music tonight</Badge>}
              {venue.verifiedBusiness ? <Badge tone="gold">Verified business</Badge> : <Badge tone="muted">Not yet claimed</Badge>}
              {venue.sponsored && <Badge tone="neutral">Sponsored</Badge>}
            </div>
          </div>
          <SaveButton list="favorites" id={venue.id} establishmentId={venue.id} label={venue.name} />
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={walkingDirectionsUrl(venue.lat, venue.lng)} target="_blank" rel="noopener noreferrer" onClick={() => track(venue.id, "directions_click")} className="inline-flex h-10 items-center rounded-full bg-brand px-4 text-sm font-semibold text-brand-ink">
            Walking directions ↗
          </a>
          {venue.website && (
            <a href={venue.website} target="_blank" rel="noopener noreferrer" onClick={() => track(venue.id, "website_click")} className="inline-flex h-10 items-center rounded-full border border-line bg-surface px-4 text-sm font-semibold">
              Website ↗
            </a>
          )}
          {venue.phone && <a href={`tel:${venue.phone.replace(/[^\d+]/g, "")}`} className="inline-flex h-10 items-center rounded-full border border-line bg-surface px-4 text-sm font-semibold">Call</a>}
          {venue.socials.instagram && <a href={venue.socials.instagram} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center rounded-full border border-line bg-surface px-4 text-sm font-semibold">Instagram ↗</a>}
          {venue.socials.facebook && <a href={venue.socials.facebook} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center rounded-full border border-line bg-surface px-4 text-sm font-semibold">Facebook ↗</a>}
        </div>
      </header>

      {(upcomingExceptions.length > 0 || venue.announcements.length > 0) && (
        <section aria-label="Announcements" className="space-y-2">
          {upcomingExceptions.map((x) => (
            <Card key={x.id} className="border-warn/40 bg-warn/5 p-4">
              <p className="font-semibold">{x.label}</p>
              <p className="text-sm text-muted">
                {x.startDate === x.endDate ? formatDateShort(x.startDate) : `${formatDateShort(x.startDate)} – ${formatDateShort(x.endDate)}`}
                {x.days ? ` · ${formatDays(x.days)} only` : ""}
              </p>
              <SourceNote className="mt-1" meta={x.meta} />
            </Card>
          ))}
          {venue.announcements.map((a) => (
            <Card key={a.id} className="p-4">
              <div className="flex items-center gap-2"><p className="font-semibold">{a.title}</p><ConfidenceBadge confidence={a.meta.confidence} /></div>
              <p className="mt-1 text-sm">{a.body}</p>
              <SourceNote className="mt-1" meta={a.meta} />
            </Card>
          ))}
        </section>
      )}

      <section aria-labelledby="about">
        <h2 id="about" className="sr-only">About</h2>
        <p className="max-w-2xl text-lg leading-relaxed">{venue.description}</p>
        <div className="mt-3 flex flex-wrap gap-1.5">{venue.atmosphere.map((a) => <Badge key={a} tone="neutral">{a}</Badge>)}</div>
      </section>

      <div className="grid gap-8 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-8">
          <section aria-labelledby="hh">
            <SectionHeader id="hh" title="Happy hour" />
            {hh.length ? <div className="grid gap-3 sm:grid-cols-2">{hh.map((h) => <HappyHourCard key={h.happyHour.id} view={h} />)}</div> : <EmptyState title="No happy hour published" body="If this venue runs one, its schedule hasn't been confirmed from a public source yet." />}
          </section>

          <section aria-labelledby="week">
            <SectionHeader id="week" title="Specials this week" />
            {week.every((d) => d.items.length === 0) ? (
              <EmptyState title="No other specials published" />
            ) : (
              <div className="space-y-4">
                {week.filter((d) => d.items.length).map((d, i) => (
                  <div key={d.date}>
                    <p className="eyebrow mb-1">{d.date === now.date ? "Today" : `${DAY_NAMES[weekdayOf(d.date)]} · ${formatDateShort(d.date).split(", ")[1]}`}</p>
                    <Card className="px-4"><ul className="divide-y divide-line">{d.items.map((s) => <SpecialRow key={s.special.id + i} view={s} showVenue={false} />)}</ul></Card>
                  </div>
                ))}
              </div>
            )}
            {unscheduled.length > 0 && (
              <div className="mt-4">
                <p className="mb-1 text-sm font-semibold">Listed without days or times (unconfirmed)</p>
                <Card className="px-4"><ul className="divide-y divide-line">{unscheduled.map((s) => <SpecialRow key={s.special.id} view={s} showVenue={false} />)}</ul></Card>
              </div>
            )}
          </section>

          <section aria-labelledby="events">
            <SectionHeader id="events" title="Music & events" eyebrow="Next 30 days" />
            {events.length ? <Card className="px-4"><ul className="divide-y divide-line">{events.slice(0, 12).map((e) => <EventRow key={`${e.event.id}-${e.occurrence.date}`} view={e} showDate />)}</ul></Card> : <EmptyState title="No events published" />}
          </section>
        </div>

        <aside className="space-y-6">
          <section aria-labelledby="hours">
            <SectionHeader id="hours" title="Hours" />
            <Card className="p-4">
              <p className={cx("mb-2 text-sm font-semibold", status.state === "open" ? "text-live" : "text-muted")}>{status.label}</p>
              <table className="w-full text-sm">
                <tbody>
                  {dayOrder.map((wd) => {
                    const date = nextDateFor(wd);
                    const h = hoursForDate(venue, date);
                    const isToday = date === now.date;
                    return (
                      <tr key={wd} className={cx(isToday && "font-semibold")}>
                        <th scope="row" className="py-1 pr-3 text-left font-normal">{DAY_NAMES[wd].slice(0, 3)}{isToday ? " (today)" : ""}</th>
                        <td className="tabular py-1 text-right">
                          {h.kind === "unknown" ? <span className="text-muted">Not posted</span> : h.kind === "closed" ? <span className="text-muted">Closed{h.exception ? "*" : ""}</span> : h.intervals.map((iv) => `${formatMinutes(iv.start)}–${formatMinutes(iv.end)}`).join(", ") + (h.exception ? "*" : "")}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {dayOrder.some((wd) => { const h = hoursForDate(venue, nextDateFor(wd)); return h.kind !== "unknown" && h.exception; }) && <p className="mt-1 text-xs text-muted">* Special hours this week.</p>}
              {venue.hours.windows.some((w) => w.label) && (
                <ul className="mt-2 space-y-0.5 text-xs text-muted">
                  {[...new Set(venue.hours.windows.filter((w) => w.label).map((w) => `${DAY_NAMES[w.day].slice(0, 3)}: ${w.label}`))].map((l) => <li key={l}>{l}</li>)}
                </ul>
              )}
              <div className="mt-2 flex items-center gap-2"><ConfidenceBadge confidence={venue.hours.meta.confidence} /></div>
              <SourceNote className="mt-2" meta={venue.hours.meta} report={{ establishmentId: venue.id, targetType: "hours", targetId: venue.id, label: `Hours at ${venue.name}` }} />
              <p className="mt-3 text-sm"><span className="font-semibold">Kitchen:</span> {venue.kitchenHours ? "See above" : <span className="text-muted">Kitchen hours not published</span>}</p>
            </Card>
          </section>

          <section aria-labelledby="entry">
            <SectionHeader id="entry" title="Entry & details" />
            <Card className="divide-y divide-line text-sm">
              <div className="flex justify-between gap-3 p-3"><span className="text-muted">Age / entry policy</span><span className="text-right">{venue.entryPolicy.text ?? "Not published. Bring a valid ID."}</span></div>
              <div className="flex justify-between gap-3 p-3"><span className="text-muted">Cover charge</span><span>{tri(venue.features.coverCharge, "Sometimes", "No cover")}</span></div>
              <div className="flex justify-between gap-3 p-3"><span className="text-muted">Outdoor seating</span><span>{tri(venue.features.outdoorSeating, "Yes", "No")}</span></div>
              <div className="flex justify-between gap-3 p-3"><span className="text-muted">Sports bar</span><span>{tri(venue.features.sportsBar, "Yes", "No")}</span></div>
              <div className="flex justify-between gap-3 p-3"><span className="text-muted">Photos</span><span className="text-right text-muted">None uploaded yet</span></div>
            </Card>
          </section>

          <section aria-labelledby="sources">
            <SectionHeader id="sources" title="Sources" />
            <Card className="p-4 text-sm">
              <p className="text-muted">Last verified {formatDateShort(venue.lastVerifiedAt)}.</p>
              <ul className="mt-2 space-y-1.5">
                {venue.sourceIds.map((id) => data.sources.find((s) => s.id === id)).filter(Boolean).map((s) => (
                  <li key={s!.id}><a href={s!.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">{s!.label}</a></li>
                ))}
              </ul>
              <ReportButton className="mt-3" target={{ establishmentId: venue.id, targetType: "establishment", targetId: venue.id, label: venue.name }} />
            </Card>
          </section>

          {!venue.verifiedBusiness && (
            <Card className="bg-brand p-4 text-brand-ink">
              <p className="font-semibold">Do you run {venue.name}?</p>
              <p className="mt-1 text-sm text-brand-ink/80">Claim it to post specials, events and hours directly. Free.</p>
              <ButtonLink href={`/business/onboarding?venue=${venue.slug}`} variant="gold" size="sm" className="mt-3">Claim this bar</ButtonLink>
            </Card>
          )}
        </aside>
      </div>
    </article>
  );
}
