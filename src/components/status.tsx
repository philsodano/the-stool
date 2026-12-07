"use client";
import type { Confidence } from "@/lib/types";
import type { OpenStatus } from "@/lib/engine/engine";
import type { AnyStatus } from "@/lib/derive";
import { formatMinutes } from "@/lib/engine/time";
import { Badge } from "./ui";

export function OpenBadge({ status }: { status: OpenStatus }) {
  if (status.state === "open")
    return (
      <Badge tone={status.closesSoon ? "warn" : "live"} dot>
        {status.closesSoon ? "Closing soon" : "Open now"}
      </Badge>
    );
  if (status.state === "unknown") return <Badge tone="muted">Hours not posted</Badge>;
  return <Badge tone="muted">Closed</Badge>;
}

export function ConfidenceBadge({ confidence }: { confidence: Confidence }) {
  if (confidence === "confirmed") return null;
  return <Badge tone="warn">{confidence === "conflicting" ? "Sources disagree" : "Unconfirmed"}</Badge>;
}

/** One badge that summarizes a happy hour / special / event's timing for the chosen day. */
export function TimingBadge({ status, kind = "special" }: { status: AnyStatus; kind?: "happy_hour" | "special" | "event" }) {
  const label = kind === "happy_hour" ? "Happy hour" : kind === "event" ? "Event" : "Special";
  switch (status.timing) {
    case "active":
      if (status.live) return <Badge tone="gold" dot>{kind === "happy_hour" ? "Happy hour now" : kind === "event" ? "Happening now" : "On now"}</Badge>;
      return <Badge tone="warn">Possibly on now · verify</Badge>;
    case "starts_soon":
      return <Badge tone="brand">Starts in {"minutesAway" in status ? status.minutesAway : "?"} min</Badge>;
    case "upcoming":
      return <Badge tone="neutral">Later today{status.occurrence?.start != null ? ` · ${formatMinutes(status.occurrence.start)}` : ""}</Badge>;
    case "today_time_unposted":
      return <Badge tone="neutral">Today · time not posted</Badge>;
    case "ended":
      return <Badge tone="muted">Ended today</Badge>;
    case "unavailable":
      return <Badge tone="danger">Venue closed today</Badge>;
    case "expired":
      return <Badge tone="muted">Expired</Badge>;
    case "unscheduled":
      return <Badge tone="warn">Days/times unknown</Badge>;
    case "scheduled":
      return <Badge tone="neutral">Scheduled</Badge>;
    default:
      return <Badge tone="muted">{label} not on this day</Badge>;
  }
}
