#!/usr/bin/env node

import { pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";
import {
  classifyExpectedEnvironment503,
  verifyRuntimeBuild,
} from "./lib/runtime-build.mjs";

export function collectAccessibilitySnapshot(options = {}) {
  const fullyClipped = (style, rect) => {
    const legacy = style.clip.match(/^rect\((.*)\)$/);
    if (legacy) {
      const values = legacy[1].split(/[,\s]+/).filter(Boolean).map(Number.parseFloat);
      if (values.length === 4 && values.every(Number.isFinite)) {
        const [top, right, bottom, left] = values;
        if (right <= left || bottom <= top) return true;
      }
    }

    const inset = style.clipPath.match(/^inset\((.*?)(?:\s+round\s+.*)?\)$/);
    if (!inset) return false;
    const values = inset[1].trim().split(/\s+/);
    const [top, right = top, bottom = top, left = right] = values.length === 3
      ? [values[0], values[1], values[2], values[1]]
      : values;
    const pixels = ([top, right, bottom, left]).map((value, index) => {
      const axis = index % 2 === 0 ? rect.height : rect.width;
      return value?.endsWith("%") ? Number.parseFloat(value) * axis / 100 : Number.parseFloat(value);
    });
    return pixels.every(Number.isFinite) &&
      (pixels[0] + pixels[2] >= rect.height || pixels[1] + pixels[3] >= rect.width);
  };
  const visible = (element) => {
    const rect = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    return rect.width > 0 && rect.height > 0 &&
      style.visibility !== "hidden" && style.display !== "none" &&
      !fullyClipped(style, rect);
  };
  const rgba = (value) => {
    const match = value.match(/rgba?\(([^)]+)\)/);
    if (!match) return null;
    const values = match[1].split(/[\s,/]+/).filter(Boolean).map(Number);
    if (values.length < 3 || values.some((item) => !Number.isFinite(item))) return null;
    return [values[0], values[1], values[2], values[3] ?? 1];
  };
  const luminance = (color) => {
    const channels = color.slice(0, 3).map((value) => {
      const normalized = value / 255;
      return normalized <= 0.04045
        ? normalized / 12.92
        : ((normalized + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  };
  const contrast = (a, b) => {
    const values = [luminance(a), luminance(b)].sort((left, right) => right - left);
    return (values[0] + 0.05) / (values[1] + 0.05);
  };
  const opaqueBackground = (element) => {
    for (let node = element; node; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.backgroundImage !== "none") return null;
      const color = rgba(style.backgroundColor);
      if (color?.[3] === 1) return color;
    }
    return rgba(getComputedStyle(document.documentElement).backgroundColor);
  };

  if (options.mode === "focused-skip-link") {
    const element = document.activeElement;
    if (!(element instanceof HTMLAnchorElement)) {
      return { active: false, visible: false, contrastRatio: null };
    }
    const style = getComputedStyle(element);
    const foreground = rgba(style.color);
    const background = opaqueBackground(element);
    const href = element.getAttribute("href");
    const targetId = href?.startsWith("#") ? decodeURIComponent(href.slice(1)) : null;
    return {
      active: true,
      visible: visible(element),
      href,
      targetId,
      targetExists: Boolean(targetId && document.getElementById(targetId)),
      contrastRatio: foreground?.[3] === 1 && background
        ? Number(contrast(foreground, background).toFixed(2))
        : null,
    };
  }

  const headings = [...document.querySelectorAll("h1,h2,h3,h4,h5,h6")]
    .filter(visible)
    .map((heading) => Number(heading.tagName.slice(1)));
  const headingSkips = headings.filter(
    (level, index) => index > 0 && level > headings[index - 1] + 1,
  );
  const candidates = [...document.querySelectorAll("h1,h2,h3,p,a,button")]
    .filter((element) =>
      visible(element) &&
      [...element.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent.trim()),
    )
    .slice(0, 200);
  let contrastSamples = 0;
  const contrastFailures = [];
  for (const element of candidates) {
    const style = getComputedStyle(element);
    const foreground = rgba(style.color);
    const background = opaqueBackground(element);
    if (!foreground || foreground[3] !== 1 || !background) continue;
    contrastSamples += 1;
    const fontSize = Number.parseFloat(style.fontSize);
    const weight = Number.parseInt(style.fontWeight, 10) || 400;
    const threshold = fontSize >= 24 || (fontSize >= 18.66 && weight >= 700) ? 3 : 4.5;
    const ratio = contrast(foreground, background);
    if (ratio + 0.01 < threshold) {
      contrastFailures.push({
        element: element.tagName.toLowerCase(),
        text: element.textContent.trim().replace(/\s+/g, " ").slice(0, 80),
        ratio: Number(ratio.toFixed(2)),
        threshold,
      });
    }
  }
  return { headings, headingSkips, contrastSamples, contrastFailures };
}

export async function verifySkipLink(page, route, check) {
  const skipLink = page.locator('a[href="#main-content"]');
  const count = await skipLink.count();
  check(count === 1, `${route}: expected one skip link to #main-content`);
  if (count !== 1) return;

  await skipLink.focus();
  await skipLink.evaluate(async (element) => {
    await Promise.all(element.getAnimations().map((animation) => animation.finished.catch(() => undefined)));
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  const result = await page.evaluate(collectAccessibilitySnapshot, { mode: "focused-skip-link" });
  check(result.active, `${route}: skip link did not retain focus`);
  check(result.visible, `${route}: focused skip link is not visibly rendered`);
  check(
    Number.isFinite(result.contrastRatio) && result.contrastRatio + 0.01 >= 4.5,
    `${route}: focused skip-link contrast ${result.contrastRatio ?? "unmeasurable"} (want >= 4.5)`,
  );
  check(result.targetExists, `${route}: skip-link destination ${result.href ?? "missing"} does not exist`);
  if (!result.targetId || !result.targetExists) return;

  await skipLink.press("Enter");
  await page.waitForFunction((targetId) => location.hash === `#${targetId}`, result.targetId, {
    timeout: 1_000,
  }).catch(() => null);
  const destination = await page.evaluate((targetId) => {
    const target = document.getElementById(targetId);
    if (!target) return { exists: false };
    const rect = target.getBoundingClientRect();
    const focusRequired = target.hasAttribute("tabindex") ||
      target.matches("a[href],button,input,select,textarea,[contenteditable=true]");
    return {
      exists: true,
      hash: location.hash,
      inView: rect.bottom > 0 && rect.top < innerHeight,
      focusRequired,
      focused: document.activeElement === target || target.contains(document.activeElement),
    };
  }, result.targetId);
  check(destination.exists, `${route}: skip-link destination disappeared`);
  check(destination.hash === `#${result.targetId}`, `${route}: skip link did not reach #${result.targetId}`);
  check(destination.inView, `${route}: skip-link destination is outside the viewport`);
  check(!destination.focusRequired || destination.focused, `${route}: skip-link destination did not receive focus`);
}

async function main() {
const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const failures = [];
const check = (condition, message) => { if (!condition) failures.push(message); };
const buildEvidence = await verifyRuntimeBuild(base);
console.log(
  `[seo:browser] build ${buildEvidence.buildId} ${buildEvidence.localManifestFingerprint} (${buildEvidence.distDir})`,
);

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  reducedMotion: "reduce",
});
const page = await context.newPage();
const responseChecks = [];
const consoleErrors = [];
const runtimeErrors = [];

page.on("console", (message) => {
  if (
    message.type() === "error" &&
    !/Failed to load resource: the server responded with a status of 503/.test(message.text())
  ) {
    consoleErrors.push(message.text().slice(0, 240));
  }
});
page.on("pageerror", (error) => runtimeErrors.push(error.message.slice(0, 240)));
page.on("response", (response) => {
  if (response.status() < 400) return;
  responseChecks.push((async () => {
    const body = await response.text().catch(() => "");
    if (!classifyExpectedEnvironment503({
      url: response.url(),
      status: response.status(),
      body,
      retryAfter: response.headers()["retry-after"] ?? null,
    })) {
      failures.push(
        `runtime response: ${response.status()} ${response.url()} — ${body.slice(0, 160)}`,
      );
    }
  })());
});

async function settle() {
  await page.waitForTimeout(250);
  let consumed = 0;
  while (consumed < responseChecks.length) {
    const pending = responseChecks.slice(consumed);
    consumed = responseChecks.length;
    await Promise.all(pending);
  }
}

async function dismissConsent() {
  const consent = page.getByRole("button", { name: "Essentials only" });
  if (await consent.isVisible().catch(() => false)) await consent.click();
}

async function accessibilitySnapshot(route) {
  const result = await page.evaluate(collectAccessibilitySnapshot);
  check(result.headingSkips.length === 0, `${route}: heading level skip ${result.headings.join(" > ")}`);
  check(result.contrastSamples > 0, `${route}: no reliable text contrast samples`);
  check(
    result.contrastFailures.length === 0,
    `${route}: contrast failures ${JSON.stringify(result.contrastFailures.slice(0, 5))}`,
  );
}

for (const route of ["/for/server-owners", "/for/developers", "/plans/membership", "/plans/vip", "/plans/enterprise"]) {
  await page.goto(`${base}${route}`, { waitUntil: "load" });
  await dismissConsent();
  check(await page.locator('[aria-label="Member navigation"]').count() === 0, `${route}: member nav rendered`);
  check(await page.locator("footer").count() === 1, `${route}: expected one public footer`);
  check(await page.locator("h1").count() === 1, `${route}: expected one H1`);
  if (["/for/server-owners", "/plans/membership"].includes(route)) {
    await accessibilitySnapshot(route);
  }
  await settle();
}

await page.goto(`${base}/`, { waitUntil: "load" });
await dismissConsent();
await verifySkipLink(page, "/", check);
const menuButton = page.locator('button[aria-label="Open Menu"]');
check(await menuButton.count() === 1, "/: mobile menu control missing");
if (await menuButton.count()) await menuButton.click();
const mobileNav = page.locator("#public-mobile-navigation");
check(await mobileNav.count() === 1, "/: open mobile navigation missing");
for (const [group, hrefs] of [
  ["Solutions", ["/for/server-owners", "/for/developers"]],
  ["Plans", ["/plans/membership"]],
]) {
  await mobileNav.getByRole("button", { name: group }).click();
  for (const href of hrefs) {
    check(
      await mobileNav.locator(`a[href="${href}"]`).count() > 0,
      `/: open ${group} mobile navigation missing ${href}`,
    );
  }
}
check(await mobileNav.locator('a[href="/blog"]').count() > 0, "/: open mobile navigation missing /blog");
check(
  await page.evaluate(() => Boolean(document.activeElement?.closest("#public-mobile-navigation"))),
  "/: opening mobile navigation did not move focus inside it",
);
await page.keyboard.press("Tab");
check(
  await page.evaluate(() => {
    const active = document.activeElement;
    return active instanceof HTMLElement &&
      active !== document.body &&
      active.getClientRects().length > 0 &&
      Boolean(active.closest("header"));
  }),
  "/: representative mobile Tab left the visible navigation focus order",
);
await page.keyboard.press("Escape");
await settle();

await page.goto(`${base}/blog`, { waitUntil: "load" });
await dismissConsent();
await accessibilitySnapshot("/blog");
const visibleArchiveCards = await page.locator('a[href="/blog/how-to-advertise-fivem-server"]').evaluateAll(
  (elements) => elements.filter((element) => element.getClientRects().length > 0).length,
);
check(visibleArchiveCards === 1, "/blog: duplicate static/DB archive card remains");
await settle();

for (const route of ["/school/lessons/server-cfg", "/school/lessons/txadmin-tour"]) {
  await page.goto(`${base}${route}`, { waitUntil: "load" });
  await dismissConsent();
  check(await page.locator("h1").count() === 1, `${route}: expected one rendered H1`);
  await settle();
}

await page.setViewportSize({ width: 1440, height: 1000 });
await page.goto(`${base}/plans/membership`, { waitUntil: "load" });
await dismissConsent();
check(await page.locator("footer").count() === 1, "/plans/membership desktop: footer missing or duplicated");
check(await page.locator('nav[aria-label="Primary navigation"]').count() === 1, "/plans/membership desktop: public primary nav missing or duplicated");
await page.keyboard.press("Tab");
check(
  await page.evaluate(() => {
    const active = document.activeElement;
    return active instanceof HTMLElement && active !== document.body && active.getClientRects().length > 0;
  }),
  "/plans/membership desktop: first Tab did not reach a visible focus target",
);
await settle();

const cta = page.locator('a[data-marketing-event="select_plan"][data-event-billing="yearly"]').first();
const expectedCta = "/checkout?tier=pro&billing=yearly&path=server_owner&source=plan-membership";
check(await cta.getAttribute("href") === expectedCta, `/plans/membership: yearly CTA does not target ${expectedCta}`);
await cta.click();
await page.waitForURL((url) =>
  url.pathname === "/checkout" &&
  url.searchParams.get("tier") === "pro" &&
  url.searchParams.get("billing") === "yearly" &&
  url.searchParams.get("path") === "server_owner" &&
  url.searchParams.get("source") === "plan-membership",
);
check(
  page.url() === `${base}${expectedCta}`,
  `/plans/membership: CTA final destination ${page.url()} (want ${base}${expectedCta})`,
);

await settle();
failures.push(...[...new Set(consoleErrors)].map((error) => `console: ${error}`));
failures.push(...[...new Set(runtimeErrors)].map((error) => `pageerror: ${error}`));

await page.close();
await context.close();
await browser.close();

console.log(`[seo:browser] ${failures.length ? `FAIL (${failures.length})` : "PASS"}`);
for (const failure of failures) console.error(`  - ${failure}`);
if (failures.length) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
