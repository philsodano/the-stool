"use client";
import { useState } from "react";
import type { VerificationMeta } from "@/lib/types";
import { useTown } from "@/lib/client/data-context";
import { formatDateShort } from "@/lib/engine/time";
import { staleness } from "@/lib/derive";
import { cx } from "./ui";
import { ReportButton, type ReportTarget } from "./report";

const KIND_LABEL: Record<string, string> = {
  business_submission: "Business",
  official_site: "Official site",
  official_menu: "Official menu",
  official_social: "Official social",
  listing: "Listing",
  directory: "Directory",
  news: "News",
};

/** "Verified Dec 7 · 2 sources" with expandable provenance, notes and a report link. */
export function SourceNote({ meta, report, className }: { meta: VerificationMeta; report?: ReportTarget; className?: string }) {
  const { data, now } = useTown();
  const [open, setOpen] = useState(false);
  const sources = meta.sourceIds.map((id) => data.sources.find((s) => s.id === id)).filter(Boolean);
  const age = staleness(meta.verifiedAt, now.date);
  return (
    <div className={cx("text-xs text-muted", className)}>
      <button type="button" onClick={() => setOpen((o) => !o)} className="inline-flex items-center gap-1 underline-offset-2 hover:underline" aria-expanded={open}>
        <span className={cx(age.level === "stale" && "text-warn")}>
          Verified {formatDateShort(meta.verifiedAt)}
          {age.level === "stale" ? ` (${age.days} days ago)` : ""}
        </span>
        <span aria-hidden>·</span>
        <span>
          {sources.length || "No"} source{sources.length === 1 ? "" : "s"}
        </span>
        <span aria-hidden>{open ? "▴" : "▾"}</span>
      </button>
      {open && (
        <div className="mt-2 space-y-1.5 rounded-xl bg-surface-2 p-3">
          {meta.note && <p className="text-ink">{meta.note}</p>}
          {sources.length === 0 && <p>Posted directly by the business.</p>}
          <ul className="space-y-1">
            {sources.map((s) => (
              <li key={s!.id}>
                <span className="font-semibold text-ink">{KIND_LABEL[s!.kind] ?? s!.kind}:</span>{" "}
                <a href={s!.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                  {s!.label}
                </a>
                {s!.publishedAt ? ` (published ${formatDateShort(s!.publishedAt)})` : ""}
                {s!.snapshotAt && s!.snapshotAt !== s!.checkedAt ? ` (page copy from ${formatDateShort(s!.snapshotAt)})` : ""}
              </li>
            ))}
          </ul>
          {report && <ReportButton target={report} className="mt-1" />}
        </div>
      )}
    </div>
  );
}
