"use client";
import { useTown } from "@/lib/client/data-context";

export function DemoNotice({ area }: { area: "business" | "admin" }) {
  const { isDemo } = useTown();
  if (!isDemo) return null;
  return (
    <div className="border-b border-warn/30 bg-warn/10 px-4 py-2 text-center text-xs text-warn">
      <strong>Demo mode:</strong> no database is connected, so {area === "admin" ? "admin actions" : "your posts"} are saved in this browser only and show up across the app here, but nobody else sees them.
      {area === "admin" ? " In production this console requires an admin account." : " In production posting requires an approved claim."}
    </div>
  );
}
