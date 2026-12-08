import Link from "next/link";
import { Wordmark } from "@/components/brand";
import { DemoNotice } from "@/components/demo-notice";

export default function BusinessLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh">
      <header className="border-b border-line bg-forest-deep text-cream print:hidden">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
          <Link href="/business" className="flex items-center gap-2">
            <Wordmark size="sm" />
            <span className="rounded-full bg-gold px-2 py-0.5 text-[11px] font-bold tracking-wide text-charcoal uppercase">for Business</span>
          </Link>
          <nav className="flex items-center gap-4 text-sm font-semibold">
            <Link href="/business/dashboard" className="text-cream/80 hover:text-cream">Dashboard</Link>
            <Link href="/" className="hidden text-cream/60 hover:text-cream sm:inline">Consumer app ↗</Link>
          </nav>
        </div>
      </header>
      <div className="print:hidden"><DemoNotice area="business" /></div>
      <main id="main" className="mx-auto max-w-5xl px-4 py-6 pb-24">{children}</main>
    </div>
  );
}
