// PR3 landing before/after screenshots.
//
// VPS SAFETY (project CLAUDE.md): ONE browser, ONE context, reused across every
// shot, closed in a finally. Only four page loads total; the section shots are
// element clips taken from the already-loaded page. Never run this as a fleet.
//
//   node scripts/pr3-landing-shots.mjs <before|after> <baseUrl> <outDir>
//
// e.g. node scripts/pr3-landing-shots.mjs before https://fivemcoach.com <dir>
//      node scripts/pr3-landing-shots.mjs after  http://127.0.0.1:3005    <dir>
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

const [label, base, outDir] = process.argv.slice(2);
if (!label || !base || !outDir) {
  console.error("usage: pr3-landing-shots.mjs <label> <baseUrl> <outDir>");
  process.exit(1);
}
mkdirSync(outDir, { recursive: true });

const SECTIONS = [
  ["hero", "#top"],
  ["audience-paths", ".hero-paths"],
  ["capabilities", "#system"],
  ["three-ways", "#paths"],
  ["process", "#process"],
  ["overview", "#overview"],
  ["team", "#team"],
  ["pricing", "#pricing"],
  ["final-cta", "#final-cta"],
];

// Cookie consent, the sticky buy bars and the mobile CTA all float over the
// page; they are real UI but they hide the section being photographed.
const HIDE_OVERLAYS = `
  [aria-describedby="cookie-consent-desc"],
  [class*=cookie],[id*=cookie],[class*=Cookie],
  [class*=sticky-buy],[class*=stickybar],[class*=MobileStickyCTA] { display: none !important; }
  [role="dialog"] { display: none !important; }
  /* Capture-only: content-visibility:auto sections are skipped by the
     full-page capture and come out blank. This does not change the page. */
  section, .vsl { content-visibility: visible !important; }
`;

const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ colorScheme: "dark", deviceScaleFactor: 1 });
  const page = await ctx.newPage();

  const load = async (url, width, height) => {
    await page.setViewportSize({ width, height });
    await page.goto(url, { waitUntil: "networkidle", timeout: 90_000 });
    await page.addStyleTag({ content: HIDE_OVERLAYS });
    // content-visibility:auto sections only lay out once scrolled through.
    await page.evaluate(async () => {
      const step = window.innerHeight;
      for (let y = 0; y < document.body.scrollHeight; y += step) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 90));
      }
      window.scrollTo(0, 0);
      await new Promise((r) => setTimeout(r, 400));
    });
  };

  // --- desktop 1440 -------------------------------------------------------
  await load(`${base}/en`, 1440, 900);
  await page.screenshot({ path: join(outDir, `${label}-desktop-full.png`), fullPage: true });
  console.log(`${label}-desktop-full.png`);

  for (const [name, sel] of SECTIONS) {
    const el = page.locator(sel).first();
    if (!(await el.count())) {
      console.log(`  (skip ${name}: ${sel} not found)`);
      continue;
    }
    await el.scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    await el.screenshot({ path: join(outDir, `${label}-desktop-${name}.png`) }).catch((e) => {
      console.log(`  (clip failed ${name}: ${String(e).slice(0, 80)})`);
    });
    console.log(`  ${label}-desktop-${name}.png`);
  }

  // --- mobile 375 ---------------------------------------------------------
  await load(`${base}/en`, 375, 812);
  await page.screenshot({ path: join(outDir, `${label}-mobile-full.png`), fullPage: true });
  const heroM = page.locator("#top").first();
  await heroM.scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await heroM.screenshot({ path: join(outDir, `${label}-mobile-hero.png`) });
  console.log(`${label}-mobile-full.png + ${label}-mobile-hero.png`);

  // --- overflow + heading audit at 375 / 768 / 1440 -----------------------
  const audit = [];
  for (const w of [375, 768, 1440]) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.waitForTimeout(400);
    const r = await page.evaluate(() => {
      const doc = document.documentElement;
      // Only elements that actually widen the page count. Anything clipped by an
      // ancestor (marquee tracks, masked strips) is intentionally wider than the
      // viewport and must not be reported.
      const clipped = (el) => {
        for (let p = el.parentElement; p; p = p.parentElement) {
          const o = getComputedStyle(p);
          if (o.overflowX !== "visible" || o.overflow !== "visible") return true;
        }
        return false;
      };
      const overflow = [];
      if (doc.scrollWidth > doc.clientWidth) {
        for (const el of document.querySelectorAll("main *")) {
          const b = el.getBoundingClientRect();
          if (b.width > 0 && b.right > doc.clientWidth + 2 && !clipped(el)) {
            overflow.push(
              `${el.tagName.toLowerCase()}.${String(el.className || "").split(" ")[0]} right=${Math.round(b.right)}`,
            );
          }
        }
      }
      const levels = [...document.querySelectorAll("main h1,main h2,main h3,main h4")].map((h) =>
        Number(h.tagName[1]),
      );
      let skips = 0;
      for (let i = 1; i < levels.length; i++) if (levels[i] - levels[i - 1] > 1) skips++;
      return {
        scrollW: doc.scrollWidth,
        clientW: doc.clientWidth,
        horizontalOverflow: doc.scrollWidth > doc.clientWidth,
        offenders: overflow.slice(0, 8),
        h1Count: levels.filter((l) => l === 1).length,
        headingSkips: skips,
        headings: levels.join(""),
      };
    });
    audit.push({ width: w, ...r });
  }
  console.log(JSON.stringify({ label, audit }, null, 2));
} finally {
  await browser.close();
}

