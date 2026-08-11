import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import path from "node:path";
const out = process.argv[2] || "detail-shot";
mkdirSync(out, { recursive: true });
let browser;
try {
  browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1100 }, colorScheme: "dark", deviceScaleFactor: 1 });
  await ctx.addInitScript(() => { try { localStorage.setItem("theme", "dark"); } catch {} });
  const page = await ctx.newPage();
  await page.goto("http://localhost:3007/en/services", { waitUntil: "networkidle", timeout: 45000 });
  await page.addStyleTag({ content: "[class*=cookie]{display:none!important}" });
  const store = page.locator("#store");
  await store.scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  // expand the FIRST "More details" in the first category
  const btn = page.getByRole("button", { name: "More details" }).first();
  if (await btn.count()) { await btn.click(); await page.waitForTimeout(500); }
  const box = await store.boundingBox();
  if (box) await page.screenshot({ path: path.join(out, "card-expanded.png"), clip: { x: box.x, y: box.y, width: box.width, height: Math.min(box.height, 900) } });
  console.log("saved card-expanded.png");
} finally { if (browser) await browser.close(); }
console.log("done");

