"use client";
import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";
import type { Map as LeafletMap, LayerGroup } from "leaflet";
import type { VenueView } from "@/lib/derive";
import type { CollegeTown } from "@/lib/types";
import { config, hasMapbox } from "@/lib/config";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export const walkingDirectionsUrl = (lat: number, lng: number) =>
  `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=walking`;

function markerColor(v: VenueView) {
  if (v.happyHourNow) return { bg: "#c9a45c", fg: "#121311", ring: "#8c6c30" };
  if (v.open.state === "open") return { bg: "#1e3a2b", fg: "#f4ede0", ring: "#f4ede0" };
  return { bg: "#6b6d64", fg: "#f4ede0", ring: "#f4ede0" };
}

/**
 * Leaflet map. Uses Mapbox raster tiles when NEXT_PUBLIC_MAPBOX_TOKEN is set; otherwise
 * OpenStreetMap's public tiles (fine for an MVP, switch to a paid tile host at scale).
 */
export function MapView({
  town,
  venues,
  userLocation,
  selectedId,
  onSelect,
}: {
  town: CollegeTown;
  venues: VenueView[];
  userLocation: { lat: number; lng: number } | null;
  selectedId?: string | null;
  onSelect?: (id: string) => void;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const layer = useRef<LayerGroup | null>(null);
  const L = useRef<typeof import("leaflet") | null>(null);

  useEffect(() => {
    let cancelled = false;
    void import("leaflet").then((mod) => {
      if (cancelled || !el.current || map.current) return;
      const Leaf = (mod.default ?? mod) as typeof import("leaflet");
      L.current = Leaf;
      const m = Leaf.map(el.current, { zoomControl: true, attributionControl: true }).fitBounds(town.bounds, { padding: [20, 20] });
      if (hasMapbox) {
        Leaf.tileLayer(`https://api.mapbox.com/styles/v1/mapbox/light-v11/tiles/{z}/{x}/{y}?access_token=${config.mapboxToken}`, {
          tileSize: 512,
          zoomOffset: -1,
          maxZoom: 20,
          attribution: '© <a href="https://www.mapbox.com/about/maps/">Mapbox</a> © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        }).addTo(m);
      } else {
        Leaf.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        }).addTo(m);
      }
      layer.current = Leaf.layerGroup().addTo(m);
      map.current = m;
      draw();
    });
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [town.slug]);

  function draw() {
    const Leaf = L.current;
    const group = layer.current;
    if (!Leaf || !group) return;
    group.clearLayers();
    for (const v of venues) {
      const c = markerColor(v);
      const selected = v.venue.id === selectedId;
      const icon = Leaf.divIcon({
        className: "",
        iconSize: [selected ? 40 : 32, selected ? 40 : 32],
        iconAnchor: [selected ? 20 : 16, selected ? 20 : 16],
        html: `<div style="width:100%;height:100%;border-radius:999px;background:${c.bg};color:${c.fg};border:2px solid ${c.ring};display:grid;place-items:center;font:700 12px/1 var(--font-sans);box-shadow:0 2px 8px rgba(0,0,0,.35)">${v.happyHourNow ? "HH" : v.liveMusicTonight ? "♪" : v.venue.verifiedBusiness ? "✓" : "•"}</div>`,
      });
      const events = v.eventsTonight.map((e) => `<li>${esc(e.event.title)}</li>`).join("");
      const popup = `
        <div style="min-width:200px">
          <strong style="font-size:15px">${esc(v.venue.name)}</strong>
          <div style="font-size:12px;opacity:.75">${esc(v.venue.address.split(",")[0])}</div>
          <div style="margin-top:6px;font-size:13px">${esc(v.open.label)}</div>
          ${v.happyHourNow ? `<div style="font-size:13px;font-weight:700;color:#8c6c30">Happy hour now: ${esc(v.happyHourNow.happyHour.title)}</div>` : ""}
          ${!v.happyHourNow && v.happyHourMaybe ? `<div style="font-size:12px;color:#9a6b12">Happy hour may be on (sources disagree)</div>` : ""}
          ${v.specialsToday ? `<div style="font-size:13px">${v.specialsToday} deal${v.specialsToday === 1 ? "" : "s"} left today</div>` : ""}
          ${events ? `<div style="font-size:13px;margin-top:4px">Tonight:<ul style="margin:2px 0 0 16px;padding:0">${events}</ul></div>` : ""}
          <div style="margin-top:8px;display:flex;gap:10px;font-size:13px;font-weight:700">
            <a href="/bars/${esc(v.venue.slug)}">View bar</a>
            <a href="${walkingDirectionsUrl(v.venue.lat, v.venue.lng)}" target="_blank" rel="noopener">Walk there ↗</a>
          </div>
        </div>`;
      const marker = Leaf.marker([v.venue.lat, v.venue.lng], { icon, title: v.venue.name, keyboard: true, zIndexOffset: v.happyHourNow ? 1000 : 0 }).bindPopup(popup).addTo(group);
      marker.on("click", () => onSelect?.(v.venue.id));
      if (selected) marker.openPopup();
    }
    if (userLocation) {
      Leaf.circleMarker([userLocation.lat, userLocation.lng], { radius: 7, color: "#fff", weight: 2, fillColor: "#2f6fdb", fillOpacity: 1 }).bindTooltip("You").addTo(group);
    }
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => draw(), [venues, userLocation, selectedId]);

  return <div ref={el} className="h-full w-full" role="application" aria-label={`Map of bars in ${town.name}`} />;
}
