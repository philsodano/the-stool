// End-to-end demo-mode flow: claim -> admin approve -> business quick post -> consumer sees it.
// Usage: node scripts/e2e-demo.mjs <baseUrl> <outDir>
import { chromium } from "playwright";
const [base, out] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
await ctx.addInitScript(() => {
  const k = "stool:user:v1";
  const cur = JSON.parse(localStorage.getItem(k) || "{}");
  if (!cur.ageConfirmedAt) localStorage.setItem(k, JSON.stringify({ ...cur, ageConfirmedAt: new Date().toISOString() }));
});
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
page.on("console", (m) => m.type() === "error" && errors.push(`console: ${m.text()}`));
page.on("dialog", (d) => d.accept());
const step = (s) => console.log("✓", s);

await page.goto(`${base}/business/onboarding`, { waitUntil: "networkidle" });
await page.getByRole("button", { name: /Grain Craft Bar/ }).click();
await page.getByLabel("Legal business name").fill("Test Hospitality LLC");
await page.getByLabel("Your name").fill("Test Owner");
await page.getByLabel("Work email").fill("owner@example.com");
await page.getByRole("button", { name: "Continue" }).click();
await page.getByLabel("Delaware liquor license number").fill("TEST-0000");
await page.locator('input[type="checkbox"]').check();
await page.getByRole("button", { name: "Review" }).click();
await page.getByRole("button", { name: /Submit/ }).click();
await page.getByText(/submitted|received|review/i).first().waitFor();
step("claim submitted");

await page.goto(`${base}/business/dashboard`, { waitUntil: "networkidle" });
await page.getByText("No verified venues").waitFor();
step("dashboard locked before approval");

await page.goto(`${base}/admin/verification`, { waitUntil: "networkidle" });
await page.screenshot({ path: `${out}/admin_verification.png`, fullPage: true });
await page.getByPlaceholder(/Reviewer note/).fill("License matched; called venue");
await page.getByRole("button", { name: "Approve" }).click();
await page.getByText("Decided").waitFor();
step("claim approved");

const t0 = Date.now();
await page.goto(`${base}/business/dashboard`, { waitUntil: "networkidle" });
await page.getByRole("heading", { name: "Grain Craft Bar" }).waitFor();
await page.getByLabel("Title").fill("E2E test pint");
await page.getByLabel("Price ($)").fill("3");
await page.getByLabel("Starts").fill("00:00");
await page.getByLabel(/^Ends/).fill("23:59");
await page.screenshot({ path: `${out}/dashboard_quickpost.png`, fullPage: true });
await page.getByRole("button", { name: "Publish now" }).click();
await page.getByText("Published.").waitFor();
step(`quick post published (${((Date.now() - t0) / 1000).toFixed(1)}s automated)`);

await page.goto(`${base}/specials`, { waitUntil: "networkidle" });
await page.getByText("E2E test pint").first().waitFor();
step("special visible on consumer Specials page");
await page.goto(`${base}/bars/grain-craft-bar-kitchen`, { waitUntil: "networkidle" });
await page.getByText("E2E test pint").first().waitFor();
const verified = await page.getByText(/Verified/).count();
step(`special visible on profile; verified markers: ${verified}`);

// report flow -> admin queue
await page.getByRole("button", { name: /Report/ }).first().click();
await page.getByRole("dialog").getByRole("button").filter({ hasText: /price|time|closed|wrong|longer/i }).first().click().catch(() => {});
await page.screenshot({ path: `${out}/report_dialog.png` });
const submit = page.getByRole("dialog").getByRole("button", { name: /Send|Submit/ });
if (await submit.count()) { await submit.first().click(); await page.waitForTimeout(800); }
await page.goto(`${base}/admin/reports`, { waitUntil: "networkidle" });
const reportCards = await page.getByRole("button", { name: "Mark resolved" }).count();
step(`admin reports queue shows ${reportCards} open report(s)`);

for (const p of ["/admin", "/admin/establishments", "/admin/data", "/admin/placements", "/admin/towns", "/admin/tiers", "/admin/analytics", "/admin/audit"]) {
  await page.goto(base + p, { waitUntil: "networkidle" });
  await page.screenshot({ path: `${out}/admin_${p.split("/")[2] ?? "overview"}.png`, fullPage: true });
}
step("admin sections rendered");
await page.setViewportSize({ width: 1280, height: 900 });
await page.goto(`${base}/admin/data`, { waitUntil: "networkidle" });
await page.screenshot({ path: `${out}/admin_data_desktop.png` });
await page.goto(`${base}/business/dashboard`, { waitUntil: "networkidle" });
await page.getByRole("tab", { name: "Hours & closures" }).click();
await page.screenshot({ path: `${out}/dashboard_hours_desktop.png`, fullPage: true });

console.log(errors.length ? `ERRORS:\n${errors.join("\n")}` : "no console errors");
await browser.close();
