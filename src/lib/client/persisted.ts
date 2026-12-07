"use client";
import { useSyncExternalStore } from "react";

/**
 * Minimal persisted store on localStorage with cross-tab sync.
 * Used for the signed-out user's favorites/saves/preferences and for demo-mode writes.
 */
export function createPersistedStore<T>(key: string, initial: T) {
  let state: T = initial;
  let loaded = false;
  const listeners = new Set<() => void>();

  const load = () => {
    if (loaded || typeof window === "undefined") return;
    loaded = true;
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) state = { ...initial, ...JSON.parse(raw) };
    } catch {
      // Corrupt or blocked storage: keep defaults.
    }
    window.addEventListener("storage", (e) => {
      if (e.key !== key) return;
      try {
        state = e.newValue ? { ...initial, ...JSON.parse(e.newValue) } : initial;
      } catch {
        state = initial;
      }
      listeners.forEach((l) => l());
    });
  };

  const get = () => {
    load();
    return state;
  };

  const set = (updater: T | ((prev: T) => T)) => {
    load();
    state = typeof updater === "function" ? (updater as (p: T) => T)(state) : updater;
    try {
      window.localStorage.setItem(key, JSON.stringify(state));
    } catch {
      // Quota or private mode: state still updates in memory.
    }
    listeners.forEach((l) => l());
  };

  const subscribe = (l: () => void) => {
    listeners.add(l);
    return () => listeners.delete(l);
  };

  function useStore(): T;
  function useStore<S>(selector: (s: T) => S): S;
  function useStore<S>(selector?: (s: T) => S) {
    return useSyncExternalStore(
      subscribe,
      () => (selector ? selector(get()) : get()),
      () => (selector ? selector(initial) : initial),
    );
  }

  return { get, set, subscribe, useStore, reset: () => set(initial) };
}
