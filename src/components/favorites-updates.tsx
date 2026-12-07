"use client";
import { useEffect, useMemo } from "react";
import { useTown } from "@/lib/client/data-context";
import { userStore } from "@/lib/client/user-store";

/**
 * In-app notifications: specials and events posted by your favorite bars that you
 * haven't seen yet. Also fires a local browser notification if you've allowed them.
 * (Server push needs VAPID keys + Supabase; see README.)
 */
export function useFavoriteUpdates() {
  const { data } = useTown();
  const user = userStore.useStore();
  const items = useMemo(() => {
    const favs = new Set(user.favorites);
    const seen = new Set(user.seen);
    const specials = data.specials.filter((s) => favs.has(s.establishmentId) && !seen.has(s.id) && user.notify.favoritesNewSpecials).map((s) => ({ id: s.id, kind: "special" as const, title: s.title, venue: data.establishments.find((e) => e.id === s.establishmentId)! }));
    const events = data.events.filter((e) => favs.has(e.establishmentId) && !seen.has(e.id) && user.notify.favoritesNewEvents).map((e) => ({ id: e.id, kind: "event" as const, title: e.title, venue: data.establishments.find((x) => x.id === e.establishmentId)! }));
    return [...specials, ...events];
  }, [data, user.favorites, user.seen, user.notify]);
  const markSeen = () => userStore.set((u) => ({ ...u, seen: [...new Set([...u.seen, ...items.map((i) => i.id)])] }));
  return { items, markSeen };
}

/** When a bar is favorited, everything it has already posted counts as seen. */
export function SeedSeenOnFavorite() {
  const { data } = useTown();
  const favorites = userStore.useStore((u) => u.favorites);
  useEffect(() => {
    const seen = new Set(userStore.get().seen);
    const fresh = [...data.specials, ...data.events].filter((x) => favorites.includes(x.establishmentId) && !seen.has(x.id));
    const seededFor = new Set(userStore.get().seededFavorites);
    const newFavs = favorites.filter((f) => !seededFor.has(f));
    if (!newFavs.length) return;
    const toSeed = fresh.filter((x) => newFavs.includes(x.establishmentId)).map((x) => x.id);
    userStore.set((u) => ({ ...u, seen: [...new Set([...u.seen, ...toSeed])], seededFavorites: [...seededFor, ...newFavs] }));
  }, [favorites, data]);
  return null;
}
