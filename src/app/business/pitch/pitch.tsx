"use client";
import QRCode from "qrcode";
import { useEffect, useMemo, useState } from "react";
import { useTown } from "@/lib/client/data-context";
import { compareRank, happyHourViews, specialViews } from "@/lib/derive";
import { Button, Card, inputClass } from "@/components/ui";

/**
 * One printable page to hand a bar manager. The QR code opens the claim flow with
 * their bar already picked. Every number on it comes from the live listing.
 */
export function Pitch({ initialSlug }: { initialSlug: string | null }) {
  const { data, now } = useTown();
  const venues = useMemo(() => [...data.establishments].sort(compareRank), [data]);
  const [slug, setSlug] = useState(initialSlug ?? "");
  const venue = venues.find((v) => v.slug === slug) ?? null;
  const [origin, setOrigin] = useState("");
  const [svg, setSvg] = useState("");

  useEffect(() => {
    setOrigin(process.env.NEXT_PUBLIC_SITE_URL || window.location.origin);
  }, []);
  const claimUrl = origin ? `${origin}/business/onboarding${venue ? `?venue=${encodeURIComponent(venue.slug)}` : ""}` : "";
  useEffect(() => {
    if (!claimUrl) return;
    void QRCode.toString(claimUrl, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#1b1d17", light: "#ffffff" } }).then(setSvg);
  }, [claimUrl]);

  // What the listing shows today, so the manager sees exactly what they'd be taking over.
  const listing = useMemo(() => {
    if (!venue) return null;
    const hh = happyHourViews(data, now).filter((h) => h.venue.id === venue.id);
    const sp = specialViews(data, now).filter((s) => s.venue.id === venue.id && !s.special.happyHourId);
    const ev = data.events.filter((e) => e.establishmentId === venue.id);
    const items = [...hh.map((h) => h.happyHour.meta), ...sp.map((s) => s.special.meta), ...ev.map((e) => e.meta)];
    const unconfirmed = items.filter((m) => m.confidence !== "confirmed").length;
    const noPrice = hh.filter((h) => h.items.length === 0).length + sp.filter((s) => s.special.price == null && !s.special.priceText).length;
    return { hh: hh.length, sp: sp.length, ev: ev.length, unconfirmed, noPrice };
  }, [venue, data, now]);

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex flex-wrap items-end gap-2 print:hidden">
        <label className="flex-1 text-sm font-semibold">
          Make a copy for one bar
          <select className={`${inputClass} mt-1`} value={slug} onChange={(e) => setSlug(e.target.value)}>
            <option value="">Any bar (QR opens the bar search)</option>
            {venues.map((v) => <option key={v.id} value={v.slug}>{v.name}</option>)}
          </select>
        </label>
        <Button onClick={() => window.print()}>Print</Button>
      </div>

      <Card className="space-y-6 p-6 sm:p-8 print:border-0 print:p-0 print:shadow-none">
        <header>
          <p className="eyebrow">The Stool · {data.town.name}</p>
          <h1 className="font-display mt-1 text-3xl leading-tight font-semibold sm:text-4xl">
            {venue ? `${venue.name}, run your own listing.` : "Run your own listing on The Stool."}
          </h1>
          <p className="mt-2 text-muted">
            The Stool shows students what&apos;s on along Main Street right now: happy hours, specials and events at every bar. Today we build each listing from public menus and posts. You know your bar better than we do.
          </p>
        </header>

        {venue && listing && (
          <section className="rounded-xl border border-line p-4">
            <p className="text-sm font-semibold">What your listing shows today</p>
            <ul className="mt-2 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
              <li><span className="tabular font-display block text-2xl font-semibold">{listing.hh}</span>happy hour{listing.hh === 1 ? "" : "s"}</li>
              <li><span className="tabular font-display block text-2xl font-semibold">{listing.sp}</span>special{listing.sp === 1 ? "" : "s"}</li>
              <li><span className="tabular font-display block text-2xl font-semibold">{listing.ev}</span>event{listing.ev === 1 ? "" : "s"}</li>
              <li><span className="tabular font-display block text-2xl font-semibold text-warn">{listing.unconfirmed}</span>marked unconfirmed</li>
            </ul>
            <p className="mt-2 text-xs text-muted">
              {listing.unconfirmed + listing.noPrice > 0
                ? `${listing.unconfirmed > 0 ? `${listing.unconfirmed} item${listing.unconfirmed === 1 ? " is" : "s are"} labeled unconfirmed` : ""}${listing.unconfirmed > 0 && listing.noPrice > 0 ? " and " : ""}${listing.noPrice > 0 ? `${listing.noPrice} show${listing.noPrice === 1 ? "s" : ""} no price` : ""} because we couldn't confirm ${listing.unconfirmed + listing.noPrice === 1 ? "it" : "them"} from a public source. Claiming fixes that.`
                : "Everything we list is confirmed from a public source. Claiming lets you keep it that way without waiting on us."}
            </p>
          </section>
        )}

        <section className="grid gap-4 sm:grid-cols-2">
          {[
            ["Post in under a minute", "Tonight's special, a band, a closure or new hours, from your phone. It goes live right away."],
            ["Get the Verified check", "Claimed bars show a Verified badge, and your posts replace anything we copied from the web."],
            ["See who looked", "Profile views, new favorites, and taps for directions and your website."],
            ["Free, and placement stays fair", "Claiming and posting cost nothing. Order on the app is editorial; paying never moves you up, and any paid spot is labeled Sponsored."],
          ].map(([t, b]) => (
            <div key={t}>
              <p className="font-semibold">{t}</p>
              <p className="mt-0.5 text-sm text-muted">{b}</p>
            </div>
          ))}
        </section>

        <section className="flex flex-col items-center gap-5 rounded-xl bg-surface-2 p-5 sm:flex-row print:bg-transparent">
          <div className="h-40 w-40 shrink-0 rounded-lg bg-white p-2" aria-label="QR code to claim your listing" role="img">
            {svg && <div className="h-full w-full [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />}
          </div>
          <div className="min-w-0">
            <p className="font-display text-xl font-semibold">Scan to claim{venue ? ` ${venue.name}` : " your bar"}</p>
            <p className="mt-1 text-sm text-muted">
              It takes a few minutes. You&apos;ll need your Delaware liquor license number. We confirm by calling the phone number listed publicly for the bar, then turn on your dashboard.
            </p>
            {claimUrl && <p className="mt-2 break-all text-xs text-muted">{claimUrl}</p>}
          </div>
        </section>
      </Card>
    </div>
  );
}
