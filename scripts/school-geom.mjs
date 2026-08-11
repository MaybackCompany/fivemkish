// Measure lesson-grid geometry on the live lesson page (run from project root).
import { chromium } from "@playwright/test";
const base = process.argv[2] || "https://fivemcoach.com";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
await page.goto(base + "/en/school/lessons/first-line-of-lua", { waitUntil: "networkidle" });
const g = await page.evaluate(() => {
  const q = (s) => document.querySelector(s);
  const box = (el) => (el ? (({ x, width }) => ({ x: Math.round(x), w: Math.round(width) }))(el.getBoundingClientRect()) : null);
  const grid = q(".fqs .lesson-grid");
  const cols = grid ? getComputedStyle(grid).gridTemplateColumns : null;
  const gap = grid ? getComputedStyle(grid).columnGap : null;
  const wrap = q(".fqs .wrap");
  const rail = grid?.children?.[0];
  const content = grid?.children?.[1];
  const toc = grid?.children?.[2];
  const prose = q(".fqs .prose");
  return {
    viewport: window.innerWidth,
    wrap: box(wrap),
    gridCols: cols,
    gap,
    rail: box(rail),
    content: box(content),
    toc: box(toc),
    prose: box(prose),
    contentToTocGap: content && toc ? Math.round(toc.getBoundingClientRect().x - (content.getBoundingClientRect().x + content.getBoundingClientRect().width)) : null,
  };
});
console.log(JSON.stringify(g, null, 2));
await browser.close();

