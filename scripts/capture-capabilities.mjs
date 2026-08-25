import { chromium } from "@playwright/test";

const cases = [
  {
    name: "desktop",
    url: "http://127.0.0.1:3012/#levers",
    viewport: { width: 1440, height: 1900 },
    colorScheme: "dark",
    reducedMotion: "reduce",
    path: "/tmp/fivem-capabilities-final-1440-dark-reduced.png",
  },
  {
    name: "mobile",
    url: "http://127.0.0.1:3012/pt-BR#levers",
    viewport: { width: 430, height: 2400 },
    colorScheme: "light",
    reducedMotion: "no-preference",
    path: "/tmp/fivem-capabilities-final-430-pt-light.png",
  },
];

const browser = await chromium.launch({ channel: "chrome" });

for (const item of cases) {
  const context = await browser.newContext({
    viewport: item.viewport,
    colorScheme: item.colorScheme,
    reducedMotion: item.reducedMotion,
  });
  await context.addInitScript(() => localStorage.setItem("cookie_consent", "rejected"));
  const page = await context.newPage();
  await page.goto(item.url, { waitUntil: "networkidle" });
  const section = page.locator("#levers");
  await section.scrollIntoViewIfNeeded();
  await page.waitForTimeout(250);
  await page.screenshot({ path: item.path });

  const result = await page.evaluate(() => {
    const grid = document.querySelector("#levers .lv3-capability-grid");
    const cards = Array.from(document.querySelectorAll("#levers .lv3-capability-card"));
    return {
      viewport: document.documentElement.clientWidth,
      pageWidth: document.documentElement.scrollWidth,
      columns: grid ? getComputedStyle(grid).gridTemplateColumns.split(" ").length : 0,
      cardCount: cards.length,
      cards: cards.map((card) => ({
        title: card.querySelector("h3")?.textContent?.trim(),
        width: Math.round(card.getBoundingClientRect().width),
      })),
    };
  });
  console.log(JSON.stringify({ name: item.name, ...result }));
  await context.close();
}

await browser.close();
