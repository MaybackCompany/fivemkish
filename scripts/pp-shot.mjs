// Screenshot the live pricing surface (run from project root: node scripts/pp-shot.mjs)
// Emits: pp-strip-shot.png (guarantee strip + cards), pp-cmp-shot.png (compare rail).
import { chromium } from "@playwright/test";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1400 }, colorScheme: "dark" });
await page.goto("https://fivemcoach.com/en/pricing", { waitUntil: "networkidle" });
// Kill the cookie banner so it never covers the shot.
await page.addStyleTag({ content: "[class*=cookie],[id*=cookie]{display:none !important}" });

const strip = page.locator(".pp-gstrip");
if (await strip.count()) {
  await strip.scrollIntoViewIfNeeded();
  await page.waitForTimeout(600);
  const grid = page.locator(".pp-grid");
  const a = await strip.boundingBox();
  const b = await grid.boundingBox();
  if (a && b) {
    await page.screenshot({
      path: "pp-strip-shot.png",
      clip: { x: a.x, y: a.y - 16, width: a.width, height: Math.min(b.y + 900 - a.y, 1360) },
    });
  }
} else {
  const grid = page.locator(".pp-grid");
  await grid.scrollIntoViewIfNeeded();
  await page.waitForTimeout(600);
  await grid.screenshot({ path: "pp-strip-shot.png" });
}

const cmp = page.locator(".cmp-rail");
await cmp.scrollIntoViewIfNeeded();
await page.waitForTimeout(600);
await cmp.screenshot({ path: "pp-cmp-shot.png" });

await browser.close();
console.log("shots saved");

