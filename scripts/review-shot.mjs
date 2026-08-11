import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import path from "node:path";
const base = process.argv[2] || "https://fivemcoach.com";
const out = process.argv[3] || "review-shot";
mkdirSync(out, { recursive: true });
let browser;
try {
  browser = await chromium.launch();
  const shots = [
    { name: "desktop-1440-dark", w: 1440, scheme: "dark" },
    { name: "desktop-1440-light", w: 1440, scheme: "light" },
    { name: "mobile-390-dark", w: 390, scheme: "dark" },
  ];
  for (const s of shots) {
    const ctx = await browser.newContext({ viewport: { width: s.w, height: 1000 }, colorScheme: s.scheme, deviceScaleFactor: 1,
      userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36" });
    await ctx.addInitScript((sc) => { try { localStorage.setItem("theme", sc); } catch {} }, s.scheme);
    const page = await ctx.newPage();
    await page.goto(base + "/en/services", { waitUntil: "networkidle", timeout: 45000 });
    await page.addStyleTag({ content: "[class*=cookie]{display:none!important}" });
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(800);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(out, s.name + ".png"), fullPage: true });
    console.log("saved", s.name);
    await ctx.close();
  }
} finally { if (browser) await browser.close(); }
console.log("done");

