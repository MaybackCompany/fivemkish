// Screenshot the astra-console dev shell for visual verification.
import { chromium } from "@playwright/test";

const OUT = process.argv[2] ?? "astra-shell.png";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto("http://localhost:4500/creator", { waitUntil: "networkidle" });
await page.waitForTimeout(600);
await page.screenshot({ path: OUT });
await browser.close();
console.log("wrote", OUT);

