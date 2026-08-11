// Screenshot the LOCAL dev pricing surface (run from project root:
// node scripts/pp-shot-local.mjs [port]) — same shots as pp-shot.mjs, against
// localhost, for verifying skin changes before a deploy.
import { chromium } from "@playwright/test";

const port = process.argv[2] ?? "3010";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1400 }, colorScheme: "dark" });
await page.goto(`http://localhost:${port}/en/pricing`, { waitUntil: "networkidle", timeout: 120000 });
await page.addStyleTag({ content: "[class*=cookie],[id*=cookie]{display:none !important}" });

const strip = page.locator(".pp-gstrip");
await strip.scrollIntoViewIfNeeded();
await page.waitForTimeout(800);
const grid = page.locator(".pp-grid");
const a = await strip.boundingBox();
const b = await grid.boundingBox();
if (a && b) {
  await page.screenshot({
    path: "pp-strip-local.png",
    clip: { x: a.x, y: a.y - 40, width: a.width, height: Math.min(b.y + 900 - a.y, 1360) },
  });
}

// Card bottoms (features + bonuses) — the zone the icon-zoo cleanup changed most.
await page.evaluate(() => {
  const g = document.querySelector(".pp-grid");
  if (g) window.scrollTo(0, g.getBoundingClientRect().bottom + window.scrollY - 900);
});
await page.waitForTimeout(600);
await page.screenshot({ path: "pp-cards-tail-local.png" });

const cmp = page.locator(".cmp-rail");
await cmp.scrollIntoViewIfNeeded();
await page.waitForTimeout(600);
await cmp.screenshot({ path: "pp-cmp-local.png" });

await browser.close();
console.log("local shots saved");

