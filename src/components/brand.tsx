import { cx } from "./ui";

/** The barstool mark. Inherits color from `currentColor` unless `filled`. */
export function StoolMark({ className, filled = false }: { className?: string; filled?: boolean }) {
  if (filled) {
    return (
      <svg viewBox="0 0 512 512" className={className} aria-hidden>
        <rect width="512" height="512" rx="112" fill="var(--forest-800)" />
        <g fill="none" stroke="var(--cream-100)" strokeLinecap="round" strokeLinejoin="round">
          <rect x="146" y="112" width="220" height="52" rx="26" fill="var(--cream-100)" stroke="none" />
          <path d="M256 164 V372" strokeWidth="30" />
          <path d="M190 300 H322" strokeWidth="22" stroke="var(--gold-500)" />
          <path d="M176 398 C 206 376, 306 376, 336 398" strokeWidth="28" />
        </g>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 512 512" className={className} fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="146" y="112" width="220" height="52" rx="26" fill="currentColor" stroke="none" />
      <path d="M256 164 V372" strokeWidth="30" />
      <path d="M190 300 H322" strokeWidth="22" />
      <path d="M176 398 C 206 376, 306 376, 336 398" strokeWidth="28" />
    </svg>
  );
}

export function Wordmark({ className, size = "md" }: { className?: string; size?: "sm" | "md" | "lg" }) {
  const s = { sm: "text-lg", md: "text-xl", lg: "text-4xl" }[size];
  const m = { sm: "h-6 w-6", md: "h-7 w-7", lg: "h-12 w-12" }[size];
  return (
    <span className={cx("inline-flex items-center gap-2", className)}>
      <StoolMark filled className={m} />
      <span className={cx("font-display leading-none font-bold tracking-tight", s)}>
        The Stool
      </span>
    </span>
  );
}

/** Monogram tile used where a venue has no uploaded logo. Never a fake photo. */
export function VenueMonogram({ name, className }: { name: string; className?: string }) {
  const initials = name
    .replace(/^the\s+/i, "")
    .split(/\s+/)
    .filter((w) => /^[A-Za-z]/.test(w))
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  return (
    <div className={cx("grid place-items-center rounded-2xl bg-brand text-brand-ink", className)} aria-hidden>
      <span className="font-display text-lg font-semibold">{initials}</span>
    </div>
  );
}
