"use client";
import { createPersistedStore } from "./persisted";

export type ThemePref = "system" | "light" | "dark";

export interface UserState {
  favorites: string[];
  savedSpecials: string[];
  savedEvents: string[];
  ageConfirmedAt: string | null;
  theme: ThemePref;
  preferredTown: string | null;
  notify: { favoritesNewSpecials: boolean; favoritesNewEvents: boolean; weeklyDigest: boolean };
  /** Ids of specials/events the user has already been notified about. */
  seen: string[];
  /** Favorites whose existing posts were already marked seen (so only NEW posts notify). */
  seededFavorites: string[];
  submittedReports: { id: string; target: string; reason: string; at: string }[];
}

export const userStore = createPersistedStore<UserState>("stool:user:v1", {
  favorites: [],
  savedSpecials: [],
  savedEvents: [],
  ageConfirmedAt: null,
  theme: "system",
  preferredTown: null,
  notify: { favoritesNewSpecials: true, favoritesNewEvents: true, weeklyDigest: false },
  seen: [],
  seededFavorites: [],
  submittedReports: [],
});

export function toggleIn(list: string[], id: string): string[] {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}
