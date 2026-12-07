import type { ReactNode } from "react";
export function Prose({ eyebrow, title, children, updated }: { eyebrow?: string; title: string; children: ReactNode; updated?: string }) {
  return (
    <article className="max-w-2xl">
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h1 className="font-display text-4xl font-semibold">{title}</h1>
      {updated && <p className="mt-1 text-sm text-muted">Last updated {updated}</p>}
      <div className="mt-6 space-y-4 leading-relaxed [&_h2]:font-display [&_h2]:mt-8 [&_h2]:text-2xl [&_h2]:font-semibold [&_li]:ml-5 [&_li]:list-disc [&_a]:underline">{children}</div>
    </article>
  );
}
