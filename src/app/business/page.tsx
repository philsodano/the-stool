import type { Metadata } from "next";
import { ButtonLink, Card } from "@/components/ui";

export const metadata: Metadata = { title: "The Stool for Business" };

const STEPS = [
  ["Find your bar", "Search the directory. If you're not listed, tell us and we'll add you."],
  ["Prove you run it", "Give your Delaware liquor license number and your role. We call the phone number listed publicly for your venue to confirm. Paying doesn't verify you; proof does."],
  ["Get approved", "An admin reviews the claim, usually within a couple of business days."],
  ["Post in under a minute", "Specials, happy hours, events, closures and hours, straight from your phone. Updates go live immediately."],
];

export default function BusinessLanding() {
  return (
    <div className="space-y-10">
      <section className="rounded-[var(--radius-card)] bg-brand p-6 text-brand-ink sm:p-10">
        <p className="eyebrow !text-gold">The Stool for Business</p>
        <h1 className="font-display mt-2 max-w-2xl text-4xl leading-tight font-semibold sm:text-5xl">Fill seats on slow nights. Post a special in under a minute.</h1>
        <p className="mt-3 max-w-xl text-brand-ink/80">Students check The Stool before they head to Main Street. Verified bars control their own hours, specials and events, and see how many people looked.</p>
        <div className="mt-6 flex flex-wrap gap-2">
          <ButtonLink href="/business/onboarding" variant="gold" size="lg">Claim your bar, free</ButtonLink>
          <ButtonLink href="/business/dashboard" variant="secondary" size="lg">Go to dashboard</ButtonLink>
          <ButtonLink href="/business/pitch" variant="secondary" size="lg">Printable one-pager</ButtonLink>
        </div>
      </section>
      <section>
        <h2 className="font-display mb-4 text-2xl font-semibold">How verification works</h2>
        <ol className="grid gap-3 sm:grid-cols-2">
          {STEPS.map(([t, b], i) => (
            <Card key={t} className="p-5">
              <p className="tabular font-display text-3xl font-semibold text-accent">{i + 1}</p>
              <p className="mt-1 font-semibold">{t}</p>
              <p className="mt-1 text-sm text-muted">{b}</p>
            </Card>
          ))}
        </ol>
      </section>
      <section className="grid gap-3 sm:grid-cols-3">
        <Card className="p-5"><p className="font-semibold">Free to be listed</p><p className="mt-1 text-sm text-muted">The consumer app and your verified listing are free. Paid features come later and are always optional.</p></Card>
        <Card className="p-5"><p className="font-semibold">Honest placement</p><p className="mt-1 text-sm text-muted">Paid placements are labeled Sponsored and never reorder organic results.</p></Card>
        <Card className="p-5"><p className="font-semibold">Compliance</p><p className="mt-1 text-sm text-muted">You&apos;re responsible for promotions complying with Delaware OABCC rules. We don&apos;t allow drinking games or volume challenges.</p></Card>
      </section>
    </div>
  );
}
