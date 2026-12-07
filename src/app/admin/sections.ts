export const SECTIONS = [
  { key: "overview", label: "Overview" },
  { key: "verification", label: "Verification queue" },
  { key: "reports", label: "User reports" },
  { key: "establishments", label: "Establishments" },
  { key: "data", label: "Data quality" },
  { key: "placements", label: "Featured & sponsored" },
  { key: "towns", label: "Towns" },
  { key: "tiers", label: "Subscription tiers" },
  { key: "analytics", label: "Analytics" },
  { key: "audit", label: "Audit log" },
] as const;
export type SectionKey = (typeof SECTIONS)[number]["key"];
