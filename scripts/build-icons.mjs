// Rasterizes the brand mark into PWA / Apple / favicon PNGs.  node scripts/build-icons.mjs
import sharp from "sharp";
import { readFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
const root = resolve(import.meta.dirname, "..");
const svg = readFileSync(resolve(root, "public/brand/logo-mark.svg"));
mkdirSync(resolve(root, "public/icons"), { recursive: true });
const out = [
  ["public/icons/icon-192.png", 192],
  ["public/icons/icon-512.png", 512],
  ["src/app/apple-icon.png", 180],
  ["src/app/icon.png", 64],
];
for (const [p, size] of out) await sharp(svg).resize(size, size).png().toFile(resolve(root, p));
// Maskable: full-bleed background with the mark inside the 80% safe zone.
const inner = await sharp(svg).resize(410, 410).png().toBuffer();
await sharp({ create: { width: 512, height: 512, channels: 4, background: "#1E3A2B" } })
  .composite([{ input: inner, gravity: "center" }]).png().toFile(resolve(root, "public/icons/icon-maskable-512.png"));
console.log("icons written");
