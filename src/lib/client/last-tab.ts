"use client";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const KEY = "stool:last-tab";
export const MAIN_TABS = ["/", "/specials", "/explore", "/events", "/profile"];
const LABELS: Record<string, string> = { "/": "Home", "/specials": "Specials", "/explore": "Explore", "/events": "Events", "/profile": "Profile" };

const tabOf = (path: string) => (path === "/" ? "/" : MAIN_TABS.find((t) => t !== "/" && path.startsWith(t)));

/**
 * The main tab the user was last on. Detail pages (a bar profile) use it so the
 * nav highlight and back link follow where the user came from.
 */
export function useLastTab(): { href: string; label: string } {
  const path = usePathname();
  const [last, setLast] = useState("/");
  useEffect(() => {
    const t = tabOf(path);
    if (t) {
      sessionStorage.setItem(KEY, t);
      setLast(t);
    } else {
      setLast(sessionStorage.getItem(KEY) ?? "/");
    }
  }, [path]);
  const current = tabOf(path) ?? last;
  return { href: current, label: LABELS[current] ?? "Home" };
}
