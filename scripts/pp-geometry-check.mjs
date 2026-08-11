// One-shot geometry probe for /en/pricing (run from project root: node pp-geometry-check.mjs)
import { chromium } from "@playwright/test";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1200 } });
await page.goto("https://fivemcoach.com/en/pricing", { waitUntil: "networkidle" });

const data = await page.evaluate(() => {
  const cards = [...document.querySelectorAll(".pp-card")];
  return cards.map((c) => {
    const r = (sel) => {
      const el = c.querySelector(sel);
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return { top: Math.round(b.top), bottom: Math.round(b.bottom), h: Math.round(b.height) };
    };
    const card = c.getBoundingClientRect();
    const last = c.lastElementChild?.getBoundingClientRect();
    return {
      name: c.querySelector(".pp-card__h")?.textContent,
      cardBottom: Math.round(card.bottom),
      cta: r(".pp-card__cta"),
      checksTop: r(".pp-checks")?.top ?? null,
      contentEnd: Math.round(last?.bottom ?? 0),
      tailVoid: Math.round(card.bottom - (last?.bottom ?? card.bottom)),
    };
  });
});
console.log(JSON.stringify(data, null, 2));
await browser.close();

