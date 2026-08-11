import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import path from "node:path";
const out = process.argv[2] || "pkg-shot";
mkdirSync(out, { recursive: true });
let browser;
try {
  browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, colorScheme: "dark", deviceScaleFactor: 1 });
  await ctx.addInitScript(() => { try { localStorage.setItem("theme", "dark"); } catch {} });
  const page = await ctx.newPage();
  await page.goto("http://localhost:3007/en/services", { waitUntil: "networkidle", timeout: 45000 });
  await page.addStyleTag({ content: "[class*=cookie]{display:none!important}" });
  const pkg = page.locator("#packages");
  await pkg.scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await pkg.screenshot({ path: path.join(out, "packages-collapsed.png") });
  console.log("saved packages-collapsed.png");
  // expand the LAST package card's accordion (Custom Build)
  const btns = page.getByRole("button", { name: "What's included" });
  const n = await btns.count();
  if (n) { await btns.nth(n - 1).click(); await page.waitForTimeout(450); }
  await pkg.screenshot({ path: path.join(out, "packages-last-expanded.png") });
  console.log("saved packages-last-expanded.png (expanded card =", n, "of", n, ")");
  // also expand the FIRST one too (multi-open) to check middle stays put
  if (n) { await btns.nth(0).click(); await page.waitForTimeout(450); }
  await pkg.screenshot({ path: path.join(out, "packages-first-and-last-expanded.png") });
  console.log("saved packages-first-and-last-expanded.png");
} finally {
  if (browser) await browser.close();
}
console.log("done");

