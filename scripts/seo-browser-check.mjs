#!/usr/bin/env node

import { chromium } from "@playwright/test";

const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const failures = [];
const check = (condition, message) => { if (!condition) failures.push(message); };

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true });
const page = await context.newPage();

for (const route of ["/services", "/services/digital"]) {
  await page.goto(`${base}${route}`, { waitUntil: "load" });
  check(await page.locator('[aria-label="Member navigation"]').count() === 0, `${route}: member nav rendered`);
  check(await page.locator("footer").count() === 1, `${route}: expected one public footer`);
  check(await page.locator("h1").count() === 1, `${route}: expected one H1`);
}

await page.goto(`${base}/`, { waitUntil: "load" });
const menuButton = page.locator('button[aria-label="Open menu"]');
check(await menuButton.count() === 1, "/: mobile menu control missing");
if (await menuButton.count()) await menuButton.click();
for (const href of ["/services", "/pricing", "/hire-fivem-developer", "/custom-fivem-scripts", "/learn", "/tools"]) {
  check(await page.locator(`a[href="${href}"]`).count() > 0, `/: mobile navigation missing ${href}`);
}

await page.goto(`${base}/blog`, { waitUntil: "load" });
await page.waitForTimeout(500);
const visibleArchiveCards = await page.locator('.post-grid a[href="/blog/how-to-advertise-fivem-server"]').evaluateAll(
  (elements) => elements.filter((element) => element.getClientRects().length > 0).length,
);
check(visibleArchiveCards === 1, "/blog: duplicate static/DB archive card remains");

for (const route of ["/school/lessons/server-cfg", "/school/lessons/txadmin-tour"]) {
  await page.goto(`${base}${route}`, { waitUntil: "load" });
  check(await page.locator("h1").count() === 1, `${route}: expected one rendered H1`);
}

await page.setViewportSize({ width: 1440, height: 1000 });
await page.goto(`${base}/services`, { waitUntil: "load" });
check(await page.locator("footer").count() === 1, "/services desktop: footer missing or duplicated");
check(await page.locator('nav[aria-label="Primary"]').count() === 1, "/services desktop: public primary nav missing or duplicated");

await page.close();
await context.close();
await browser.close();

console.log(`[seo:browser] ${failures.length ? `FAIL (${failures.length})` : "PASS"}`);
for (const failure of failures) console.error(`  - ${failure}`);
if (failures.length) process.exitCode = 1;

