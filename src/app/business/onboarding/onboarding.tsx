"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { useTown } from "@/lib/client/data-context";
import { overlayStore, submitClaim } from "@/lib/client/actions";
import { getBrowserSupabase } from "@/lib/supabase/client";
import { Button, ButtonLink, Card, Field, inputClass, cx } from "@/components/ui";
import { VenueMonogram } from "@/components/brand";

const STEP_NAMES = ["Venue", "Business", "Verification", "Review"];

export function Onboarding({ initialSlug }: { initialSlug: string | null }) {
  const { data, isDemo } = useTown();
  const claims = overlayStore.useStore((o) => o.claims);
  const [step, setStep] = useState(initialSlug ? 1 : 0);
  const [venueId, setVenueId] = useState<string | null>(data.establishments.find((e) => e.slug === initialSlug)?.id ?? null);
  const [q, setQ] = useState("");
  const [form, setForm] = useState({ businessName: "", contactName: "", contactEmail: "", role: "owner" as "owner" | "manager" | "staff", licenseNumber: "", evidence: "", attest: false });
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [error, setError] = useState("");
  const sb = getBrowserSupabase();
  const [user, setUser] = useState<User | null>(null);
  useEffect(() => { if (sb) void sb.auth.getUser().then(({ data }) => setUser(data.user)); }, [sb]);

  const venue = data.establishments.find((e) => e.id === venueId);
  const matches = useMemo(() => data.establishments.filter((e) => e.name.toLowerCase().includes(q.toLowerCase()) || e.address.toLowerCase().includes(q.toLowerCase())), [data, q]);
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));
  const emailOk = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.contactEmail);
  const step1Ok = form.businessName.trim().length >= 2 && form.contactName.trim().length >= 2 && emailOk;
  const step2Ok = form.licenseNumber.trim().length >= 3 && form.attest;

  if (state === "done" || (venue && claims.some((c) => c.establishmentId === venue.id && c.status === "submitted"))) {
    return (
      <Card className="mx-auto max-w-lg p-6 text-center">
        <p className="eyebrow">Claim submitted</p>
        <h1 className="font-display mt-1 text-3xl font-semibold">We&apos;ll verify {venue?.name ?? "your bar"}</h1>
        <p className="mt-2 text-sm text-muted">Next, an admin checks your license number and calls the phone number listed publicly for the venue. You&apos;ll get dashboard access once approved.</p>
        {isDemo && <p className="mt-4 rounded-xl bg-warn/10 p-3 text-sm text-warn">Demo: approve it yourself in the <Link href="/admin/verification" className="font-semibold underline">admin verification queue</Link>, then open the dashboard.</p>}
        <ButtonLink href="/business/dashboard" className="mt-5">Go to dashboard</ButtonLink>
      </Card>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header>
        <h1 className="font-display text-3xl font-semibold">Claim your bar</h1>
        <ol className="mt-4 flex gap-2" aria-label="Progress">
          {STEP_NAMES.map((n, i) => (
            <li key={n} className={cx("flex-1 rounded-full py-1.5 text-center text-xs font-semibold", i === step ? "bg-brand text-brand-ink" : i < step ? "bg-surface-2" : "border border-line text-muted")} aria-current={i === step ? "step" : undefined}>
              {i + 1}. {n}
            </li>
          ))}
        </ol>
      </header>

      {sb && !user && (
        <Card className="p-4 text-sm">You need to be signed in to claim a business. <Link href="/profile" className="font-semibold underline">Sign in on your profile page</Link>, then come back.</Card>
      )}

      {step === 0 && (
        <Card className="space-y-3 p-5">
          <Field label="Which bar do you run?">
            <input className={inputClass} value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${data.town.name} listings`} autoFocus />
          </Field>
          <ul className="max-h-80 divide-y divide-line overflow-auto rounded-xl border border-line">
            {matches.map((e) => (
              <li key={e.id}>
                <button onClick={() => { setVenueId(e.id); setStep(1); }} disabled={e.verifiedBusiness} className="flex w-full items-center gap-3 p-3 text-left hover:bg-surface-2 disabled:opacity-50">
                  <VenueMonogram name={e.name} className="h-10 w-10" />
                  <span className="flex-1"><span className="block font-semibold">{e.name}</span><span className="text-sm text-muted">{e.address}</span></span>
                  {e.verifiedBusiness && <span className="text-xs text-muted">Already verified</span>}
                </button>
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted">Not listed? Email the team and we&apos;ll add your venue after confirming it from a public source.</p>
        </Card>
      )}

      {step === 1 && venue && (
        <Card className="space-y-4 p-5">
          <p className="text-sm">Claiming <strong>{venue.name}</strong> · <button className="underline" onClick={() => setStep(0)}>change</button></p>
          <Field label="Legal business name"><input className={inputClass} value={form.businessName} onChange={(e) => set("businessName", e.target.value)} placeholder="e.g. Main Street Hospitality LLC" /></Field>
          <Field label="Your name"><input className={inputClass} value={form.contactName} onChange={(e) => set("contactName", e.target.value)} autoComplete="name" /></Field>
          <Field label="Work email" hint="An address on the venue's own domain speeds up approval."><input type="email" className={inputClass} value={form.contactEmail} onChange={(e) => set("contactEmail", e.target.value)} autoComplete="email" /></Field>
          <Field label="Your role">
            <select className={inputClass} value={form.role} onChange={(e) => set("role", e.target.value as typeof form.role)}>
              <option value="owner">Owner</option><option value="manager">General / bar manager</option><option value="staff">Staff (posting only)</option>
            </select>
          </Field>
          <div className="flex justify-between"><Button variant="ghost" onClick={() => setStep(0)}>Back</Button><Button disabled={!step1Ok} onClick={() => setStep(2)}>Continue</Button></div>
        </Card>
      )}

      {step === 2 && venue && (
        <Card className="space-y-4 p-5">
          <Field label="Delaware liquor license number" hint="We match it against the state's licensee records for this address."><input className={inputClass} value={form.licenseNumber} onChange={(e) => set("licenseNumber", e.target.value)} /></Field>
          <Field label="Anything that helps us confirm (optional)" hint="e.g. 'Call the bar after 4 PM and ask for Sam'. Document uploads arrive with storage setup.">
            <textarea className={inputClass} rows={3} value={form.evidence} onChange={(e) => set("evidence", e.target.value.slice(0, 2000))} />
          </Field>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" checked={form.attest} onChange={(e) => set("attest", e.target.checked)} className="mt-1 h-4 w-4 accent-[var(--accent)]" />
            I&apos;m authorized to manage this venue&apos;s public information, and I&apos;ll only post accurate promotions that comply with Delaware alcohol regulations.
          </label>
          <div className="flex justify-between"><Button variant="ghost" onClick={() => setStep(1)}>Back</Button><Button disabled={!step2Ok} onClick={() => setStep(3)}>Review</Button></div>
        </Card>
      )}

      {step === 3 && venue && (
        <Card className="space-y-4 p-5">
          <dl className="grid grid-cols-[8rem_1fr] gap-y-2 text-sm">
            <dt className="text-muted">Venue</dt><dd>{venue.name}</dd>
            <dt className="text-muted">Business</dt><dd>{form.businessName}</dd>
            <dt className="text-muted">Contact</dt><dd>{form.contactName} · {form.contactEmail}</dd>
            <dt className="text-muted">Role</dt><dd className="capitalize">{form.role}</dd>
            <dt className="text-muted">License #</dt><dd>{form.licenseNumber}</dd>
          </dl>
          {state === "error" && <p className="text-sm text-danger">{error}</p>}
          <div className="flex justify-between">
            <Button variant="ghost" onClick={() => setStep(2)}>Back</Button>
            <Button
              disabled={state === "sending" || (!!sb && !user)}
              onClick={async () => {
                setState("sending");
                try {
                  await submitClaim({ establishmentId: venue.id, businessName: form.businessName, contactName: form.contactName, contactEmail: form.contactEmail, role: form.role, licenseNumber: form.licenseNumber, evidence: form.evidence });
                  setState("done");
                } catch (e) {
                  setError(e instanceof Error ? e.message : "Could not submit");
                  setState("error");
                }
              }}
            >
              {state === "sending" ? "Submitting…" : "Submit claim"}
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}
