// Reproduce the "Pricing nav link lands on bonus, not the cards" bug.
// Loads /en, clicks the Pricing nav link, waits for the glide+settle, then
// reports what element sits at the top of the viewport (under the 104px nav).
import { chromium } from "@playwright/test";

const port = process.argv[2] ?? "3010";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
await page.goto(`http://localhost:${port}/en`, { waitUntil: "networkidle", timeout: 120000 });
await page.addStyleTag({ content: "[class*=cookie],[id*=cookie]{display:none !important}" });

// Click the desktop Pricing nav anchor.
const link = page.locator('a[href$="#pricing"], a[href="#pricing"]').first();
await link.click();
await page.waitForTimeout(5000); // glide 720ms + layout-driven settle (up to ~3.3s)

const info = await page.evaluate(() => {
  const sec = document.getElementById("pricing");
  const rectTop = sec ? sec.getBoundingClientRect().top : null;
  // what is under the nav line (y=120)?
  const el = document.elementFromPoint(720, 120);
  const label = el ? (el.closest("[class]")?.className || el.tagName) : "none";
  const grid = document.querySelector(".pp-grid");
  const gridTop = grid ? grid.getBoundingClientRect().top : null;
  return { scrollY: window.scrollY, pricingSectionTop: rectTop, gridTop, atLine: String(label).slice(0, 80) };
});
console.log(JSON.stringify(info, null, 2));
await page.screenshot({ path: "pp-anchor-landed.png" });
await browser.close();

