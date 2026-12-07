import type { Metadata } from "next";
import Link from "next/link";
import { Wordmark } from "@/components/brand";
import { DemoNotice } from "@/components/demo-notice";

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh">
      <header className="border-b border-line bg-charcoal text-cream">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
          <Link href="/admin" className="flex items-center gap-2">
            <Wordmark size="sm" />
            <span className="rounded-full bg-cream/15 px-2 py-0.5 text-[11px] font-bold tracking-wide uppercase">Admin</span>
          </Link>
          <Link href="/" className="text-sm font-semibold text-cream/60 hover:text-cream">Consumer app ↗</Link>
        </div>
      </header>
      <DemoNotice area="admin" />
      <main id="main" className="mx-auto max-w-6xl px-4 py-6 pb-24">{children}</main>
    </div>
  );
}
