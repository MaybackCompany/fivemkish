// School layout screenshots (run from project root: node scripts/school-shots.mjs <label> [baseUrl])
// label = "before" | "after" (filename prefix). baseUrl defaults to live site.
// Emits full-page shots for landing/track/lesson/hub in light + dark to scripts/../<scratch>.
import { chromium } from "@playwright/test";
import path from "node:path";
import { mkdirSync } from "node:fs";

const label = process.argv[2] || "before";
const base = process.argv[3] || "https://fivemcoach.com";
const outDir = process.argv[4] || "school-shots";
mkdirSync(outDir, { recursive: true });

const SURFACES = [
  { name: "landing", url: "/en/school" },
  { name: "track", url: "/en/school/track/scripts" },
  { name: "lesson", url: "/en/school/lessons/first-line-of-lua" },
  { name: "hub-toolbox", url: "/en/school/toolbox" },
];

const browser = await chromium.launch();
for (const scheme of ["light", "dark"]) {
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    colorScheme: scheme,
    deviceScaleFactor: 1,
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36",
  });
  // Force next-themes to the wanted scheme before any script runs.
  await ctx.addInitScript((s) => {
    try { localStorage.setItem("theme", s); } catch {}
  }, scheme);
  const page = await ctx.newPage();
  for (const s of SURFACES) {
    try {
      await page.goto(base + s.url, { waitUntil: "networkidle", timeout: 45000 });
      await page.addStyleTag({ content: "[class*=cookie],[id*=cookie]{display:none !important}" });
      // Nudge lazy content + let fonts settle.
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await page.waitForTimeout(700);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(400);
      const file = path.join(outDir, `${label}-${s.name}-${scheme}.png`);
      await page.screenshot({ path: file, fullPage: true });
      console.log("saved", file);
    } catch (e) {
      console.log("FAIL", s.name, scheme, String(e).slice(0, 120));
    }
  }
  await ctx.close();
}
await browser.close();
console.log("done");

