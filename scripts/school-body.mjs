import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import path from "node:path";
const base = process.argv[2] || "https://fivemcoach.com";
const out = process.argv[3] || "school-body";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1400 }, colorScheme: "dark", deviceScaleFactor: 2 });
await ctx.addInitScript(() => { try { localStorage.setItem("theme","dark"); } catch {} });
const page = await ctx.newPage();
for (const slug of ["first-line-of-lua","debug-class"]) {
  await page.goto(base + "/en/school/lessons/" + slug, { waitUntil: "networkidle" });
  await page.addStyleTag({ content: "[class*=cookie]{display:none!important}" });
  await page.waitForTimeout(500);
  // the middle content column of the lesson grid
  const col = page.locator(".fqs .lesson-grid > div").nth(1);
  const el = (await col.count()) ? col : page.locator(".fqs .prose").first();
  if (await el.count()) {
    await el.screenshot({ path: path.join(out, slug + "-body.png") });
    console.log("saved", slug);
  } else { console.log("no body", slug); }
}
await browser.close();
console.log("done");

