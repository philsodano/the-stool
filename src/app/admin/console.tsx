"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTown } from "@/lib/client/data-context";
import {
  adminAddEstablishment,
  adminAddPlacement,
  adminAddTown,
  adminRemoveEstablishment,
  adminSetFeatured,
  adminSetRanks,
  adminSetTierActive,
  decideClaim,
  overlayStore,
  resolveReport,
} from "@/lib/client/actions";
import { getBrowserSupabase } from "@/lib/supabase/client";
import { hasSupabase } from "@/lib/config";
import { newId, type AuditEntry, type DemoClaim, type DemoPlacement, type DemoReport } from "@/lib/overlay";
import { compareRank, staleness } from "@/lib/derive";
import { addDays } from "@/lib/engine/time";
import type { CollegeTown, Establishment } from "@/lib/types";
import { SECTIONS, type SectionKey } from "./sections";
import { Badge, Button, Card, EmptyState, Field, SectionHeader, cx, inputClass } from "@/components/ui";


interface Tier { slug: string; name: string; price: number; features: string[]; active: boolean }
const DEFAULT_TIERS: Tier[] = [
  { slug: "free", name: "Verified (Free)", price: 0, features: ["Verified checkmark", "Edit hours, specials, events", "Basic analytics"], active: true },
  { slug: "pro", name: "Pro", price: 0, features: ["Advanced analytics", "Scheduled promotions", "Priority support"], active: false },
];

interface AdminData {
  claims: DemoClaim[];
  reports: DemoReport[];
  audit: AuditEntry[];
  placements: DemoPlacement[];
  tiers: Tier[];
  analytics: Record<string, Record<string, number>>;
}

type Access = "checking" | "ok" | "signed_out" | "forbidden";

/** Demo: everything from the local overlay. Supabase: read via RLS (admin-only policies). */
function useAdminData(): { access: Access; data: AdminData; reload: () => void } {
  const overlay = overlayStore.useStore((o) => o);
  const [remote, setRemote] = useState<AdminData | null>(null);
  const [access, setAccess] = useState<Access>(hasSupabase ? "checking" : "ok");
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    const sb = getBrowserSupabase();
    if (!sb) return;
    void (async () => {
      const { data: u } = await sb.auth.getUser();
      if (!u.user) return setAccess("signed_out");
      const { data: prof } = await sb.from("profiles").select("role").eq("id", u.user.id).single();
      if (prof?.role !== "admin") return setAccess("forbidden");
      setAccess("ok");
      const since = new Date(Date.now() - 30 * 86400_000).toISOString();
      const [vr, rp, au, pl, ti, an] = await Promise.all([
        sb.from("verification_requests").select("id, establishment_id, claimant_role, liquor_license_number, evidence_notes, status, reviewer_notes, created_at, business_accounts(legal_name, contact_name, contact_email)").order("created_at", { ascending: false }).limit(200),
        sb.from("reports").select("*").order("created_at", { ascending: false }).limit(500),
        sb.from("audit_log").select("id, actor_id, actor_role, action, table_name, record_id, created_at").order("created_at", { ascending: false }).limit(300),
        sb.from("placements").select("*").order("starts_at", { ascending: false }),
        sb.from("subscription_tiers").select("*").order("monthly_price_cents"),
        sb.from("analytics_events").select("establishment_id, name").gte("occurred_at", since).limit(10000),
      ]);
      const analytics: AdminData["analytics"] = {};
      for (const r of (an.data ?? []) as { establishment_id: string; name: string }[]) {
        (analytics[r.establishment_id] ??= {})[r.name] = (analytics[r.establishment_id][r.name] ?? 0) + 1;
      }
      setRemote({
        claims: (vr.data ?? []).map((r) => {
          const acct = (Array.isArray(r.business_accounts) ? r.business_accounts[0] : r.business_accounts) as { legal_name: string; contact_name: string; contact_email: string } | null;
          return {
            id: r.id, establishmentId: r.establishment_id, businessName: acct?.legal_name ?? "", contactName: acct?.contact_name ?? "", contactEmail: acct?.contact_email ?? "",
            role: r.claimant_role, licenseNumber: r.liquor_license_number ?? "", evidence: r.evidence_notes ?? "",
            status: r.status === "approved" ? "approved" : r.status === "rejected" ? "rejected" : "submitted", createdAt: r.created_at, reviewerNote: r.reviewer_notes ?? undefined,
          } satisfies DemoClaim;
        }),
        reports: (rp.data ?? []).map((r) => ({
          id: r.id, establishmentId: r.establishment_id, targetType: r.target_type, targetId: r.target_id, targetLabel: r.target_id ?? r.target_type,
          reason: r.reason, details: r.details ?? "", status: r.status, createdAt: r.created_at, resolutionNote: r.resolution_note ?? undefined,
        })),
        audit: (au.data ?? []).map((r) => ({ id: String(r.id), at: r.created_at, actor: `${r.actor_role ?? "system"}${r.actor_id ? ` ${String(r.actor_id).slice(0, 8)}` : ""}`, action: `${r.action} ${r.table_name}`, target: r.record_id })),
        placements: (pl.data ?? []).map((r) => ({ id: r.id, townId: r.town_id, kind: r.kind, establishmentId: r.establishment_id, paid: r.paid, startsAt: String(r.starts_at).slice(0, 10), endsAt: String(r.ends_at).slice(0, 10) })),
        tiers: (ti.data ?? []).map((r) => ({ slug: r.slug, name: r.name, price: r.monthly_price_cents / 100, features: (r.features as string[]) ?? [], active: r.active })),
        analytics,
      });
    })();
  }, [tick]);

  const demo: AdminData = useMemo(
    () => ({
      claims: overlay.claims,
      reports: overlay.reports,
      audit: overlay.audit,
      placements: overlay.placements,
      tiers: DEFAULT_TIERS.map((t) => ({ ...t, active: overlay.tiersActive[t.slug] ?? t.active })),
      analytics: overlay.analytics,
    }),
    [overlay],
  );
  return { access, data: hasSupabase ? (remote ?? { claims: [], reports: [], audit: [], placements: [], tiers: [], analytics: {} }) : demo, reload };
}

export function AdminConsole({ section }: { section: SectionKey }) {
  const { access, data, reload } = useAdminData();
  const router = useRouter();
  const after = useCallback(() => { reload(); if (hasSupabase) router.refresh(); }, [reload, router]);

  if (access === "checking") return <p className="text-muted">Checking admin access…</p>;
  if (access === "signed_out") return <EmptyState title="Sign in required" body="The admin console needs an admin account." action={<Link className="underline" href="/profile">Sign in</Link>} />;
  if (access === "forbidden") return <EmptyState title="Not authorized" body="This account is not an admin. Admin roles are granted in the database (profiles.role = 'admin')." />;

  const openClaims = data.claims.filter((c) => c.status === "submitted").length;
  const openReports = data.reports.filter((r) => r.status === "open").length;
  return (
    <div className="grid gap-6 md:grid-cols-[13rem_1fr]">
      <nav aria-label="Admin sections" className="scrollbar-none -mx-4 flex gap-1 overflow-x-auto px-4 md:mx-0 md:flex-col md:px-0">
        {SECTIONS.map((s) => (
          <Link
            key={s.key}
            href={s.key === "overview" ? "/admin" : `/admin/${s.key}`}
            aria-current={section === s.key ? "page" : undefined}
            className={cx("flex shrink-0 items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm font-semibold", section === s.key ? "bg-forest text-cream" : "text-muted hover:bg-surface-2")}
          >
            {s.label}
            {s.key === "verification" && openClaims > 0 && <Badge tone="gold">{openClaims}</Badge>}
            {s.key === "reports" && openReports > 0 && <Badge tone="warn">{openReports}</Badge>}
          </Link>
        ))}
      </nav>
      <div className="min-w-0">
        {section === "overview" && <Overview data={data} />}
        {section === "verification" && <Verification claims={data.claims} after={after} />}
        {section === "reports" && <Reports reports={data.reports} after={after} />}
        {section === "establishments" && <Establishments after={after} />}
        {section === "data" && <DataQuality />}
        {section === "placements" && <Placements placements={data.placements} after={after} />}
        {section === "towns" && <Towns after={after} />}
        {section === "tiers" && <Tiers tiers={data.tiers} after={after} />}
        {section === "analytics" && <AnalyticsView analytics={data.analytics} />}
        {section === "audit" && <Audit entries={data.audit} />}
      </div>
    </div>
  );
}

function Stat({ n, label, href }: { n: number | string; label: string; href?: string }) {
  const body = <Card className="p-4"><p className="tabular font-display text-3xl font-semibold">{n}</p><p className="text-sm text-muted">{label}</p></Card>;
  return href ? <Link href={href}>{body}</Link> : body;
}

function Overview({ data }: { data: AdminData }) {
  const { data: town, now } = useTown();
  const stale = town.establishments.filter((e) => staleness(e.lastVerifiedAt, now.date).level === "stale").length;
  const conflicting = [...town.specials, ...town.happyHours, ...town.events].filter((x) => x.meta.confidence === "conflicting").length + town.establishments.filter((e) => e.hours.meta.confidence === "conflicting").length;
  const unconfirmed = [...town.specials, ...town.happyHours, ...town.events].filter((x) => x.meta.confidence === "unconfirmed").length;
  return (
    <div className="space-y-6">
      <SectionHeader title={`${town.town.name}, ${town.town.state}`} eyebrow="Overview" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat n={town.establishments.length} label="Listed establishments" href="/admin/establishments" />
        <Stat n={town.establishments.filter((e) => e.verifiedBusiness).length} label="Verified businesses" />
        <Stat n={data.claims.filter((c) => c.status === "submitted").length} label="Claims to review" href="/admin/verification" />
        <Stat n={data.reports.filter((r) => r.status === "open").length} label="Open reports" href="/admin/reports" />
        <Stat n={town.specials.length + town.happyHours.length} label="Specials & happy hours" />
        <Stat n={town.events.length} label="Events" />
        <Stat n={unconfirmed} label="Unconfirmed items" href="/admin/data" />
        <Stat n={conflicting + stale} label="Conflicts + stale venues" href="/admin/data" />
      </div>
    </div>
  );
}

function Verification({ claims, after }: { claims: DemoClaim[]; after: () => void }) {
  const { data } = useTown();
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [err, setErr] = useState("");
  const name = (id: string) => data.establishments.find((e) => e.id === id)?.name ?? id;
  const pending = claims.filter((c) => c.status === "submitted");
  const decided = claims.filter((c) => c.status !== "submitted");
  async function decide(c: DemoClaim, approve: boolean) {
    setErr("");
    try { await decideClaim(c.id, approve, notes[c.id] ?? ""); after(); } catch (e) { setErr(e instanceof Error ? e.message : "Failed"); }
  }
  return (
    <div className="space-y-6">
      <SectionHeader title="Verification queue" eyebrow="Verified Bar Program" />
      <Card className="p-4 text-sm text-muted">
        <p className="font-semibold text-ink">Checklist before approving</p>
        <ol className="mt-1 list-decimal space-y-0.5 pl-5">
          <li>Liquor license number matches the venue in the Delaware OABCC license lookup.</li>
          <li>Call the venue&apos;s publicly listed phone number (not one the claimant gave) and confirm the claimant.</li>
          <li>Prefer a contact email on the venue&apos;s own domain.</li>
        </ol>
        <p className="mt-2">Verification is never sold. Approval doesn&apos;t change ranking.</p>
      </Card>
      {err && <p className="text-sm text-danger">{err}</p>}
      {pending.length === 0 ? <EmptyState title="No pending claims" body="New claims from /business/onboarding land here." /> : pending.map((c) => (
        <Card key={c.id} className="space-y-3 p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="font-semibold">{name(c.establishmentId)}</p>
              <p className="text-sm text-muted">{c.businessName} · {c.contactName} ({c.role}) · {c.contactEmail}</p>
            </div>
            <span className="text-xs text-muted">{new Date(c.createdAt).toLocaleString()}</span>
          </div>
          <dl className="grid gap-1 text-sm sm:grid-cols-[10rem_1fr]">
            <dt className="text-muted">License #</dt><dd>{c.licenseNumber || <em className="text-muted">not provided</em>}</dd>
            <dt className="text-muted">Evidence</dt><dd className="whitespace-pre-wrap">{c.evidence || <em className="text-muted">none</em>}</dd>
          </dl>
          <input className={inputClass} placeholder="Reviewer note (stored with the decision)" value={notes[c.id] ?? ""} onChange={(e) => setNotes({ ...notes, [c.id]: e.target.value })} />
          <div className="flex gap-2">
            <Button onClick={() => decide(c, true)}>Approve</Button>
            <Button variant="secondary" onClick={() => decide(c, false)}>Reject</Button>
          </div>
        </Card>
      ))}
      {decided.length > 0 && (
        <section>
          <SectionHeader title="Decided" />
          <Card className="divide-y divide-line text-sm">
            {decided.map((c) => (
              <div key={c.id} className="flex items-center justify-between gap-3 p-3">
                <span>{name(c.establishmentId)} <span className="text-muted">· {c.contactName}{c.reviewerNote ? ` · “${c.reviewerNote}”` : ""}</span></span>
                <Badge tone={c.status === "approved" ? "live" : "danger"}>{c.status}</Badge>
              </div>
            ))}
          </Card>
          <p className="mt-2 text-xs text-muted">Approving grants the claimant access to <Link className="underline" href="/business/dashboard">the business dashboard</Link> for that venue.</p>
        </section>
      )}
    </div>
  );
}

const REASONS: Record<string, string> = { wrong_price: "Wrong price", wrong_time: "Wrong time", no_longer_offered: "No longer offered", closed: "Closed", wrong_info: "Wrong info", other: "Other" };

function Reports({ reports, after }: { reports: DemoReport[]; after: () => void }) {
  const { data } = useTown();
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [show, setShow] = useState<"open" | "all">("open");
  const list = reports.filter((r) => show === "all" || r.status === "open");
  const venue = (id: string | null) => data.establishments.find((e) => e.id === id);
  return (
    <div className="space-y-4">
      <SectionHeader title="User reports" eyebrow="Moderation" />
      <div className="flex gap-2">
        <Button size="sm" variant={show === "open" ? "primary" : "secondary"} onClick={() => setShow("open")}>Open</Button>
        <Button size="sm" variant={show === "all" ? "primary" : "secondary"} onClick={() => setShow("all")}>All</Button>
      </div>
      {list.length === 0 ? <EmptyState title="Nothing to review" body="Reports filed from any listing (“Report an issue”) show up here." /> : list.map((r) => {
        const v = venue(r.establishmentId);
        return (
          <Card key={r.id} className="space-y-2 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold">{REASONS[r.reason] ?? r.reason} · <span className="font-normal">{r.targetLabel}</span></p>
              <Badge tone={r.status === "open" ? "warn" : r.status === "resolved" ? "live" : "neutral"}>{r.status}</Badge>
            </div>
            <p className="text-sm text-muted">{v ? <Link className="underline" href={`/bars/${v.slug}`}>{v.name}</Link> : "General"} · {new Date(r.createdAt).toLocaleString()}</p>
            {r.details && <p className="text-sm whitespace-pre-wrap">{r.details}</p>}
            {r.resolutionNote && <p className="text-xs text-muted">Resolution: {r.resolutionNote}</p>}
            {r.status === "open" && (
              <>
                <input className={inputClass} placeholder="What did you check / change?" value={notes[r.id] ?? ""} onChange={(e) => setNotes({ ...notes, [r.id]: e.target.value })} />
                <div className="flex gap-2">
                  <Button size="sm" onClick={async () => { await resolveReport(r.id, "resolved", notes[r.id] ?? ""); after(); }}>Mark resolved</Button>
                  <Button size="sm" variant="secondary" onClick={async () => { await resolveReport(r.id, "dismissed", notes[r.id] ?? ""); after(); }}>Dismiss</Button>
                </div>
              </>
            )}
          </Card>
        );
      })}
    </div>
  );
}

const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").replace(/-+/g, "-").slice(0, 60);

function Establishments({ after }: { after: () => void }) {
  const { data, now } = useTown();
  const [f, setF] = useState({ name: "", address: "", lat: "", lng: "", website: "", phone: "", sourceUrl: "" });
  const [err, setErr] = useState("");
  const latN = Number(f.lat), lngN = Number(f.lng);
  const [[s, w], [n, e]] = data.town.bounds;
  const inBounds = Number.isFinite(latN) && Number.isFinite(lngN) && latN >= s - 0.02 && latN <= n + 0.02 && lngN >= w - 0.02 && lngN <= e + 0.02;
  const valid = f.name.trim().length > 1 && f.address.trim().length > 4 && f.lat !== "" && f.lng !== "" && inBounds && /^https?:\/\//.test(f.sourceUrl);

  const sorted = [...data.establishments].sort(compareRank);
  const ranked = sorted.filter((v) => v.rank !== null);
  async function saveOrder(ids: string[], unranked: string[] = []) {
    await adminSetRanks([...ids.map((id, i) => ({ id, rank: i + 1 })), ...unranked.map((id) => ({ id, rank: null }))]);
    after();
  }
  function move(id: string, dir: -1 | 1) {
    const ids = ranked.map((x) => x.id);
    const i = ids.indexOf(id), j = i + dir;
    if (i < 0 || j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    void saveOrder(ids);
  }
  function toggleRanked(id: string) {
    const ids = ranked.map((x) => x.id);
    if (ids.includes(id)) void saveOrder(ids.filter((x) => x !== id), [id]);
    else void saveOrder([...ids, id]);
  }

  async function add() {
    setErr("");
    const est: Establishment = {
      id: newId("est"), townId: data.town.id, slug: slugify(f.name), name: f.name.trim(), address: f.address.trim(), lat: latN, lng: lngN,
      phone: f.phone || null, website: f.website || null, socials: {}, description: "", atmosphere: [], categories: ["bar"],
      features: { outdoorSeating: null, sportsBar: null, liveMusic: null, coverCharge: null },
      entryPolicy: { text: null, meta: { sourceIds: [], verifiedAt: now.date, confidence: "unconfirmed" } },
      hours: { windows: [], unknownDays: [0, 1, 2, 3, 4, 5, 6], meta: { sourceIds: [], verifiedAt: now.date, confidence: "unconfirmed", note: `Hours not yet researched. Listing source: ${f.sourceUrl}` } },
      kitchenHours: null, exceptions: [], announcements: [], status: "active", verifiedBusiness: false, logoUrl: null, photos: [],
      lastVerifiedAt: now.date, sourceIds: [], sponsored: false, featured: false, rank: null,
    };
    if (data.establishments.some((x) => x.slug === est.slug)) return setErr("A venue with that name already exists.");
    try { await adminAddEstablishment(est); after(); setF({ name: "", address: "", lat: "", lng: "", website: "", phone: "", sourceUrl: "" }); } catch (x) { setErr(x instanceof Error ? x.message : "Failed"); }
  }

  return (
    <div className="space-y-6">
      <SectionHeader title="Establishments" eyebrow={`${data.establishments.length} listed`} />
      <p className="-mt-2 text-sm text-muted">Order = default ranking everywhere bars are listed (Home, Explore &ldquo;Top spots&rdquo;, map list). It&apos;s editorial: paid placements never change it.</p>
      <Card className="divide-y divide-line">
        {sorted.map((v) => {
          const st = staleness(v.lastVerifiedAt, now.date);
          const idx = ranked.findIndex((x) => x.id === v.id);
          return (
            <div key={v.id} className="flex flex-wrap items-center gap-3 p-3 text-sm">
              <div className="flex items-center gap-1">
                <span className="tabular w-6 text-center font-display text-lg font-semibold">{v.rank ?? "–"}</span>
                <div className="flex flex-col">
                  <button aria-label={`Move ${v.name} up`} disabled={idx <= 0} onClick={() => move(v.id, -1)} className="px-1 text-xs leading-none text-muted hover:text-ink disabled:opacity-30">▲</button>
                  <button aria-label={`Move ${v.name} down`} disabled={idx < 0 || idx === ranked.length - 1} onClick={() => move(v.id, 1)} className="px-1 text-xs leading-none text-muted hover:text-ink disabled:opacity-30">▼</button>
                </div>
              </div>
              <div className="min-w-0 flex-1">
                <Link href={`/bars/${v.slug}`} className="font-semibold hover:underline">{v.name}</Link>
                <p className="text-xs text-muted">{v.address} · checked {v.lastVerifiedAt} ({st.days}d)</p>
              </div>
              <div className="flex flex-wrap gap-1">
                {v.verifiedBusiness && <Badge tone="live">Verified</Badge>}
                {v.featured && <Badge tone="gold">Featured</Badge>}
                {v.sponsored && <Badge tone="neutral">Sponsored</Badge>}
                <Badge tone={st.level === "fresh" ? "live" : st.level === "aging" ? "warn" : "danger"}>{st.level}</Badge>
              </div>
              <Button size="sm" variant="ghost" onClick={() => toggleRanked(v.id)}>{v.rank === null ? "Rank" : "Unrank"}</Button>
              <Button size="sm" variant="secondary" onClick={async () => { await adminSetFeatured(v.id, !v.featured); after(); }}>{v.featured ? "Unfeature" : "Feature"}</Button>
              <Button size="sm" variant="ghost" onClick={async () => { if (confirm(`Remove ${v.name} from listings? (Marks it closed; history is kept.)`)) { await adminRemoveEstablishment(v.id, v.name); after(); } }}>Remove</Button>
            </div>
          );
        })}
      </Card>
      <Card className="space-y-3 p-5">
        <p className="font-semibold">Add an establishment</p>
        <p className="text-sm text-muted">New listings start with unknown hours and no specials. Research them from primary sources before they show deals. A source URL is required.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Name"><input className={inputClass} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="Street address"><input className={inputClass} value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></Field>
          <Field label="Latitude" hint="From the US Census geocoder"><input className={inputClass} inputMode="decimal" value={f.lat} onChange={(e) => setF({ ...f, lat: e.target.value })} /></Field>
          <Field label="Longitude"><input className={inputClass} inputMode="decimal" value={f.lng} onChange={(e) => setF({ ...f, lng: e.target.value })} /></Field>
          <Field label="Website"><input className={inputClass} value={f.website} onChange={(e) => setF({ ...f, website: e.target.value })} /></Field>
          <Field label="Phone"><input className={inputClass} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
          <Field label="Source URL (proves it's open)"><input className={inputClass} value={f.sourceUrl} onChange={(e) => setF({ ...f, sourceUrl: e.target.value })} /></Field>
        </div>
        {f.lat !== "" && f.lng !== "" && !inBounds && <p className="text-sm text-danger">Coordinates are outside {data.town.name}&apos;s coverage area.</p>}
        {err && <p className="text-sm text-danger">{err}</p>}
        <Button disabled={!valid} onClick={add}>Add listing</Button>
      </Card>
    </div>
  );
}

function DataQuality() {
  const { data, now } = useTown();
  const est = (id: string) => data.establishments.find((e) => e.id === id);
  const items = [
    ...data.establishments.filter((e) => e.hours.meta.confidence !== "confirmed").map((e) => ({ id: `${e.id}-hours`, venue: e, label: "Hours", meta: e.hours.meta })),
    ...data.happyHours.filter((h) => h.meta.confidence !== "confirmed").map((h) => ({ id: h.id, venue: est(h.establishmentId), label: `Happy hour: ${h.title}`, meta: h.meta })),
    ...data.specials.filter((s) => s.meta.confidence !== "confirmed").map((s) => ({ id: s.id, venue: est(s.establishmentId), label: `Special: ${s.title}`, meta: s.meta })),
    ...data.events.filter((s) => s.meta.confidence !== "confirmed").map((s) => ({ id: s.id, venue: est(s.establishmentId), label: `Event: ${s.title}`, meta: s.meta })),
  ];
  const stale = data.establishments.map((e) => ({ e, st: staleness(e.lastVerifiedAt, now.date) })).filter((x) => x.st.level !== "fresh");
  const LOG: Record<string, string> = { listed: "Listed", excluded_closed: "Excluded: closed", excluded_no_alcohol_confirmed: "Excluded: alcohol not confirmed", pending_verification: "Pending verification", out_of_coverage: "Out of coverage" };
  return (
    <div className="space-y-8">
      <section>
        <SectionHeader title="Needs re-verification" eyebrow="Stale > 14 days" />
        {stale.length ? (
          <Card className="divide-y divide-line text-sm">{stale.map(({ e, st }) => <div key={e.id} className="flex justify-between p-3"><Link className="underline" href={`/bars/${e.slug}`}>{e.name}</Link><Badge tone={st.level === "aging" ? "warn" : "danger"}>{st.days} days</Badge></div>)}</Card>
        ) : <p className="text-sm text-muted">All venues were checked within 14 days.</p>}
      </section>
      <section>
        <SectionHeader title="Unconfirmed & conflicting" eyebrow={`${items.length} records`} />
        <Card className="divide-y divide-line text-sm">
          {items.map((i) => (
            <div key={i.id} className="space-y-1 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2"><span><span className="font-semibold">{i.venue?.name}</span> · {i.label}</span><Badge tone={i.meta.confidence === "conflicting" ? "danger" : "warn"}>{i.meta.confidence}</Badge></div>
              {i.meta.note && <p className="text-xs text-muted">{i.meta.note}</p>}
              <p className="text-xs text-muted">Sources: {i.meta.sourceIds.map((sid) => { const src = data.sources.find((x) => x.id === sid); return src ? <a key={sid} className="mr-2 underline" href={src.url} target="_blank" rel="noreferrer">{src.label}</a> : null; })}</p>
            </div>
          ))}
        </Card>
      </section>
      <section>
        <SectionHeader title="Research log" eyebrow="Candidates not listed" />
        <Card className="divide-y divide-line text-sm">
          {data.researchLog.map((r) => (
            <div key={r.name} className="space-y-1 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2"><span className="font-semibold">{r.name}{r.address ? <span className="font-normal text-muted"> · {r.address}</span> : null}</span><Badge tone={r.decision === "pending_verification" ? "warn" : "neutral"}>{LOG[r.decision]}</Badge></div>
              <p className="text-xs text-muted">{r.reason} (checked {r.checkedAt})</p>
            </div>
          ))}
        </Card>
      </section>
      <section>
        <SectionHeader title="Sources" eyebrow={`${data.sources.length} on file`} />
        <Card className="max-h-96 divide-y divide-line overflow-y-auto text-sm">
          {data.sources.map((s) => <div key={s.id} className="flex justify-between gap-3 p-2.5"><a className="min-w-0 truncate underline" href={s.url} target="_blank" rel="noreferrer">{s.label}</a><span className="shrink-0 text-xs text-muted">{s.kind.replaceAll("_", " ")} · {s.checkedAt}</span></div>)}
        </Card>
      </section>
    </div>
  );
}

function Placements({ placements, after }: { placements: DemoPlacement[]; after: () => void }) {
  const { data, now } = useTown();
  const [f, setF] = useState({ establishmentId: data.establishments[0]?.id ?? "", kind: "featured" as DemoPlacement["kind"], paid: false, startsAt: now.date, endsAt: addDays(now.date, 7) });
  const name = (id: string) => data.establishments.find((e) => e.id === id)?.name ?? id;
  return (
    <div className="space-y-6">
      <SectionHeader title="Featured & sponsored" eyebrow="Monetization" />
      <Card className="p-4 text-sm text-muted">
        Paid placements always display a <strong>Sponsored</strong> label and appear in their own slots. They never change organic order: “Happy hour now”, search, and sort use the same ranking for every venue. Editorial features are unpaid picks.
      </Card>
      <Card className="space-y-3 p-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Venue"><select className={inputClass} value={f.establishmentId} onChange={(e) => setF({ ...f, establishmentId: e.target.value })}>{data.establishments.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select></Field>
          <Field label="Placement"><select className={inputClass} value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as DemoPlacement["kind"] })}><option value="featured">Featured bar (homepage)</option><option value="sponsored_listing">Sponsored listing</option><option value="promoted_event">Promoted event</option></select></Field>
          <Field label="Starts"><input type="date" className={inputClass} value={f.startsAt} onChange={(e) => setF({ ...f, startsAt: e.target.value })} /></Field>
          <Field label="Ends"><input type="date" min={f.startsAt} className={inputClass} value={f.endsAt} onChange={(e) => setF({ ...f, endsAt: e.target.value })} /></Field>
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.paid} onChange={(e) => setF({ ...f, paid: e.target.checked })} /> Paid (shows “Sponsored” label)</label>
        <Button disabled={!f.establishmentId || f.endsAt <= f.startsAt} onClick={async () => { await adminAddPlacement({ ...f, townId: data.town.id }); after(); }}>Add placement</Button>
      </Card>
      {placements.length > 0 ? (
        <Card className="divide-y divide-line text-sm">
          {placements.map((p) => (
            <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
              <span><span className="font-semibold">{name(p.establishmentId)}</span> · {p.kind.replaceAll("_", " ")} · {p.startsAt} → {p.endsAt}</span>
              <div className="flex gap-1"><Badge tone={p.paid ? "gold" : "neutral"}>{p.paid ? "Sponsored" : "Editorial"}</Badge>{p.startsAt <= now.date && now.date <= p.endsAt && <Badge tone="live">running</Badge>}</div>
            </div>
          ))}
        </Card>
      ) : <EmptyState title="No placements" />}
    </div>
  );
}

function Towns({ after }: { after: () => void }) {
  const { towns } = useTown();
  const [f, setF] = useState({ name: "", state: "", uni: "", uniShort: "", lat: "", lng: "", coverage: "", timezone: "America/New_York" });
  const [msg, setMsg] = useState("");
  const latN = Number(f.lat), lngN = Number(f.lng);
  const valid = f.name.trim() && /^[A-Z]{2}$/.test(f.state) && f.uni.trim() && Number.isFinite(latN) && Number.isFinite(lngN) && f.lat && f.lng && f.coverage.trim();
  return (
    <div className="space-y-6">
      <SectionHeader title="College towns" eyebrow="Expansion" />
      <Card className="divide-y divide-line text-sm">
        {towns.map((t) => <div key={t.id} className="flex justify-between p-3"><span className="font-semibold">{t.name}, {t.state} <span className="font-normal text-muted">· {t.coverageArea}</span></span><Badge tone={t.status === "live" ? "live" : "neutral"}>{t.status.replace("_", " ")}</Badge></div>)}
      </Card>
      <Card className="space-y-3 p-5">
        <p className="font-semibold">Add a town</p>
        <p className="text-sm text-muted">New towns start as <em>coming soon</em> with no venues. Everything (engine, filters, map, business tools) is per-town, so launching means researching venues, not changing code.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Town"><input className={inputClass} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="State College" /></Field>
          <Field label="State (2 letters)"><input className={inputClass} value={f.state} onChange={(e) => setF({ ...f, state: e.target.value.toUpperCase().slice(0, 2) })} placeholder="PA" /></Field>
          <Field label="University"><input className={inputClass} value={f.uni} onChange={(e) => setF({ ...f, uni: e.target.value })} /></Field>
          <Field label="Short name"><input className={inputClass} value={f.uniShort} onChange={(e) => setF({ ...f, uniShort: e.target.value })} /></Field>
          <Field label="Center latitude"><input className={inputClass} value={f.lat} onChange={(e) => setF({ ...f, lat: e.target.value })} /></Field>
          <Field label="Center longitude"><input className={inputClass} value={f.lng} onChange={(e) => setF({ ...f, lng: e.target.value })} /></Field>
          <Field label="Coverage area"><input className={inputClass} value={f.coverage} onChange={(e) => setF({ ...f, coverage: e.target.value })} placeholder="College Ave & Beaver Ave" /></Field>
          <Field label="Time zone"><input className={inputClass} value={f.timezone} onChange={(e) => setF({ ...f, timezone: e.target.value })} /></Field>
        </div>
        {msg && <p className="text-sm text-live">{msg}</p>}
        <Button disabled={!valid} onClick={async () => {
          const slug = `${slugify(f.name)}-${f.state.toLowerCase()}`;
          const t: CollegeTown = { id: `town-${slug}`, slug, name: f.name.trim(), state: f.state, timezone: f.timezone, universityId: `college-${slugify(f.uniShort || f.uni)}`, center: { lat: latN, lng: lngN }, bounds: [[latN - 0.01, lngN - 0.015], [latN + 0.01, lngN + 0.015]], coverageArea: f.coverage.trim(), status: "coming_soon" };
          try { Intl.DateTimeFormat("en-US", { timeZone: t.timezone }); } catch { return setMsg("Unknown time zone"); }
          await adminAddTown(t, { name: f.uni.trim(), shortName: f.uniShort.trim() || f.uni.trim(), slug: slugify(f.uni) });
          after(); setMsg(`${t.name} added as coming soon.`);
        }}>Add town</Button>
      </Card>
    </div>
  );
}

function Tiers({ tiers, after }: { tiers: Tier[]; after: () => void }) {
  return (
    <div className="space-y-4">
      <SectionHeader title="Subscription tiers" eyebrow="Business plans" />
      <p className="text-sm text-muted">Billing isn&apos;t connected (no payment provider). Tiers are stored so plans can launch without schema changes. Verification stays free on every plan.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {tiers.map((t) => (
          <Card key={t.slug} className="space-y-2 p-4">
            <div className="flex items-center justify-between"><p className="font-semibold">{t.name}</p><Badge tone={t.active ? "live" : "neutral"}>{t.active ? "active" : "inactive"}</Badge></div>
            <p className="text-sm text-muted">{t.price === 0 ? "Price not set" : `$${t.price}/mo`}</p>
            <ul className="list-disc pl-5 text-sm">{t.features.map((f) => <li key={f}>{f}</li>)}</ul>
            {t.slug !== "free" && <Button size="sm" variant="secondary" onClick={async () => { await adminSetTierActive(t.slug, !t.active); after(); }}>{t.active ? "Deactivate" : "Activate"}</Button>}
          </Card>
        ))}
      </div>
    </div>
  );
}

function AnalyticsView({ analytics }: { analytics: AdminData["analytics"] }) {
  const { data, isDemo } = useTown();
  const keys = ["profile_view", "directions_click", "website_click", "favorite_add", "share"];
  const rows = data.establishments.map((e) => ({ e, c: analytics[e.id] ?? {} })).sort((a, b) => (b.c.profile_view ?? 0) - (a.c.profile_view ?? 0));
  return (
    <div className="space-y-4">
      <SectionHeader title="Engagement" eyebrow={isDemo ? "This browser only (demo)" : "Last 30 days"} />
      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="border-b border-line text-left text-xs text-muted"><th className="p-3">Venue</th>{keys.map((k) => <th key={k} className="p-3 text-right">{k.replace("_", " ")}</th>)}</tr></thead>
          <tbody>{rows.map(({ e, c }) => <tr key={e.id} className="border-b border-line last:border-0"><td className="p-3 font-semibold">{e.name}</td>{keys.map((k) => <td key={k} className="tabular p-3 text-right">{c[k] ?? 0}</td>)}</tr>)}</tbody>
        </table>
      </Card>
      <p className="text-xs text-muted">Anonymous event counts only; no user ids or IP addresses are stored.</p>
    </div>
  );
}

function Audit({ entries }: { entries: AuditEntry[] }) {
  return (
    <div className="space-y-4">
      <SectionHeader title="Audit log" eyebrow="Every admin & business change" />
      {entries.length === 0 ? <EmptyState title="No changes yet" /> : (
        <Card className="divide-y divide-line text-sm">
          {entries.map((a) => (
            <div key={a.id} className="grid gap-1 p-3 sm:grid-cols-[11rem_8rem_1fr]">
              <span className="text-xs text-muted">{new Date(a.at).toLocaleString()}</span>
              <span className="font-semibold">{a.actor}</span>
              <span>{a.action} <span className="text-muted">{a.target}{a.detail ? ` · ${a.detail}` : ""}</span></span>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
