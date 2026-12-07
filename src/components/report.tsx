"use client";
import { useRef, useState } from "react";
import { submitReport } from "@/lib/client/actions";
import { userStore } from "@/lib/client/user-store";
import { Button, cx, inputClass } from "./ui";

export interface ReportTarget {
  establishmentId: string | null;
  targetType: "establishment" | "hours" | "happy_hour" | "special" | "event" | "other";
  targetId: string | null;
  label: string;
}

const REASONS = [
  ["wrong_price", "Price is wrong"],
  ["wrong_time", "Days or times are wrong"],
  ["no_longer_offered", "No longer offered"],
  ["closed", "Venue closed / moved"],
  ["wrong_info", "Other info is wrong"],
  ["other", "Something else"],
] as const;

export function ReportButton({ target, className }: { target: ReportTarget; className?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState<string>("wrong_price");
  const [details, setDetails] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState("");

  async function send() {
    setState("sending");
    try {
      const { id } = await submitReport({ establishmentId: target.establishmentId, targetType: target.targetType, targetId: target.targetId, targetLabel: target.label, reason, details });
      userStore.set((u) => ({ ...u, submittedReports: [{ id, target: target.label, reason, at: new Date().toISOString() }, ...u.submittedReports].slice(0, 50) }));
      setState("sent");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
      setState("error");
    }
  }

  return (
    <>
      <button
        type="button"
        className={cx("text-xs font-semibold text-ink underline underline-offset-2", className)}
        onClick={() => {
          setState("idle");
          ref.current?.showModal();
        }}
      >
        Report inaccurate info
      </button>
      <dialog ref={ref} className="m-auto w-[min(92vw,28rem)] rounded-3xl border border-line bg-surface p-0 text-ink backdrop:bg-black/50" onClose={() => setDetails("")}>
        <div className="p-5">
          <h3 className="font-display text-xl font-semibold">Report a problem</h3>
          <p className="mt-1 text-sm text-muted">{target.label}</p>
          {state === "sent" ? (
            <div className="mt-4 space-y-4">
              <p className="text-sm">Thanks. An editor will check it against the venue&apos;s own sources. Until then the listing keeps its &ldquo;verified&rdquo; date so you can judge how fresh it is.</p>
              <Button onClick={() => ref.current?.close()} className="w-full">Done</Button>
            </div>
          ) : (
            <form
              className="mt-4 space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                void send();
              }}
            >
              <fieldset className="space-y-1.5">
                <legend className="sr-only">Reason</legend>
                {REASONS.map(([value, label]) => (
                  <label key={value} className="flex items-center gap-2 text-sm">
                    <input type="radio" name="reason" value={value} checked={reason === value} onChange={() => setReason(value)} className="accent-[var(--accent)]" />
                    {label}
                  </label>
                ))}
              </fieldset>
              <textarea value={details} onChange={(e) => setDetails(e.target.value.slice(0, 1000))} placeholder="What did you see? (optional, e.g. 'Drafts were $6 on Dec 5')" rows={3} className={inputClass} />
              {state === "error" && <p className="text-sm text-danger">{error}</p>}
              <div className="flex gap-2">
                <Button type="button" variant="secondary" className="flex-1" onClick={() => ref.current?.close()}>Cancel</Button>
                <Button type="submit" className="flex-1" disabled={state === "sending"}>{state === "sending" ? "Sending…" : "Send report"}</Button>
              </div>
            </form>
          )}
        </div>
      </dialog>
    </>
  );
}
