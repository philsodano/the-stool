import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "The Stool",
    short_name: "The Stool",
    description: "Where should we go tonight? Happy hours, specials and live music in your college town.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f4ede0",
    theme_color: "#1e3a2b",
    categories: ["food", "lifestyle", "entertainment"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Happy hour now", url: "/specials?now=1" },
      { name: "Map", url: "/explore?view=map" },
      { name: "Tonight's events", url: "/events" },
    ],
  };
}
