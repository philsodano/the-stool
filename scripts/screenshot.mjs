// Usage: node scripts/screenshot.mjs <baseUrl> <outDir> <path> [path...]
// Env: WIDTH (390), HEIGHT (844), DARK=1, FULL=1
import { chromium } from "playwright";
const [base, outDir, ...paths] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const ctx = await browser.newContext({
  viewport: { width: Number(process.env.WIDTH ?? 390), height: Number(process.env.HEIGHT ?? 844) },
  deviceScaleFactor: 1,
  colorScheme: process.env.DARK ? "dark" : "light",
});
await ctx.addInitScript(() => {
  const k = "stool:user:v1";
  const cur = JSON.parse(localStorage.getItem(k) || "{}");
  if (!cur.ageConfirmedAt) localStorage.setItem(k, JSON.stringify({ ...cur, ageConfirmedAt: new Date().toISOString() }));
});
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
page.on("console", (m) => m.type() === "error" && errors.push(`console: ${m.text()}`));
for (const p of paths) {
  await page.goto(base + p, { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  const name = p.replace(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, "") || "home";
  await page.screenshot({ path: `${outDir}/${name}${process.env.DARK ? "_dark" : ""}.png`, fullPage: !!process.env.FULL });
  console.log("shot", p);
}
if (errors.length) console.log(errors.join("\n"));
await browser.close();
