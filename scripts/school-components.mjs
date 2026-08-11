// Native-res crops of lesson body components + geometry at multiple widths.
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import path from "node:path";
const base = process.argv[2] || "https://fivemcoach.com";
const out = process.argv[3] || "school-components";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();

// geometry at several widths
for (const w of [1280, 1440, 1728, 1920, 2560]) {
  const p = await browser.newPage({ viewport: { width: w, height: 1000 } });
  await p.goto(base + "/en/school/lessons/first-line-of-lua", { waitUntil: "networkidle" });
  const g = await p.evaluate(() => {
    const grid = document.querySelector(".fqs .lesson-grid");
    const b = (el) => el ? (({x,width})=>({x:Math.round(x),w:Math.round(width)}))(el.getBoundingClientRect()) : null;
    const content = grid?.children?.[1];
    const cb = content?.getBoundingClientRect();
    return {
      vw: window.innerWidth,
      cols: grid ? getComputedStyle(grid).gridTemplateColumns : null,
      content: b(content),
      contentCenter: cb ? Math.round(cb.x + cb.width/2) : null,
      vpCenter: Math.round(window.innerWidth/2),
    };
  });
  console.log("GEOM", JSON.stringify(g));
  await p.close();
}

// native-res component crops at 1440 dark
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1200 }, colorScheme: "dark", deviceScaleFactor: 2 });
await ctx.addInitScript(() => { try { localStorage.setItem("theme","dark"); } catch {} });
const page = await ctx.newPage();
await page.goto(base + "/en/school/lessons/first-line-of-lua", { waitUntil: "networkidle" });
await page.addStyleTag({ content: "[class*=cookie]{display:none!important}" });

// crop the content column (the article) top portion
const content = page.locator(".fqs .lesson-grid > div").nth(1);
if (await content.count()) {
  await content.screenshot({ path: path.join(out, "content-column.png") });
  console.log("saved content-column.png");
}
// specific components if present
for (const [sel, name] of [[".fqs .meta-list","meta-list"],[".fqs .callout","callout"],[".fqs .checklist","checklist"],[".fqs .diagram","diagram"],[".fqs .ai-copy","ai-copy"]]) {
  const el = page.locator(sel).first();
  if (await el.count()) {
    try { await el.scrollIntoViewIfNeeded(); await page.waitForTimeout(200); await el.screenshot({ path: path.join(out, name+".png") }); console.log("saved", name); } catch(e){ console.log("skip", name, String(e).slice(0,60)); }
  } else { console.log("absent", name); }
}
await browser.close();
console.log("done");

