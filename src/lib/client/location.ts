"use client";
import { useSyncExternalStore } from "react";

type Loc = { lat: number; lng: number } | null;
type State = { loc: Loc; status: "idle" | "locating" | "granted" | "denied" | "unavailable" };
let state: State = { loc: null, status: "idle" };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** Location is opt-in, kept in memory only (never stored or sent to a server). */
export function requestLocation() {
  if (!("geolocation" in navigator)) {
    state = { loc: null, status: "unavailable" };
    return emit();
  }
  state = { ...state, status: "locating" };
  emit();
  navigator.geolocation.getCurrentPosition(
    (p) => {
      state = { loc: { lat: p.coords.latitude, lng: p.coords.longitude }, status: "granted" };
      emit();
    },
    () => {
      state = { loc: null, status: "denied" };
      emit();
    },
    { enableHighAccuracy: false, timeout: 10_000, maximumAge: 120_000 },
  );
}

export function useUserLocation(): State {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );
}
