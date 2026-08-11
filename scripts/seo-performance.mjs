#!/usr/bin/env node

import { writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

const baseUrl = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const label = process.argv[3] ?? "after";
const routes = [
  "/en",
  "/en/pricing",
  "/en/services",
  "/en/hire-fivem-developer",
  "/en/custom-fivem-scripts",
  "/en/blog",
  "/en/blog/txadmin-setup-guide-fivem",
  "/en/tools",
  "/en/checkup",
  "/en/classroom/make-a-fivem-server",
];

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
});

await context.addInitScript(() => {
  window.__seoVitals = { lcp: null, cls: 0, longTasks: [] };
  new PerformanceObserver((list) => {
    const entries = list.getEntries();
    if (entries.length) window.__seoVitals.lcp = entries.at(-1).startTime;
  }).observe({ type: "largest-contentful-paint", buffered: true });
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.__seoVitals.cls += entry.value;
  }).observe({ type: "layout-shift", buffered: true });
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) window.__seoVitals.longTasks.push(entry.duration);
  }).observe({ type: "longtask", buffered: true });
});

const allowedOrigin = new URL(baseUrl).origin;
await context.route("**/*", async (route) => {
  const url = route.request().url();
  if (/^(?:data:|blob:)/.test(url) || new URL(url).origin === allowedOrigin) await route.continue();
  else await route.abort("blockedbyclient");
});

const results = [];
for (const route of routes) {
  const page = await context.newPage();
  await page.goto(`${baseUrl}${route}`, { waitUntil: "load", timeout: 60_000 });
  await page.waitForTimeout(1_250);
  results.push(await page.evaluate((measuredRoute) => {
    const navigation = performance.getEntriesByType("navigation")[0];
    const resources = performance.getEntriesByType("resource");
    const sum = (items, field) => Math.round(items.reduce((total, item) => total + (item[field] || 0), 0));
    const extension = (entry, pattern) => pattern.test(new URL(entry.name).pathname);
    const images = resources.filter((entry) => entry.initiatorType === "img" || extension(entry, /\.(?:avif|gif|jpe?g|png|svg|webp)$/i));
    const scripts = resources.filter((entry) => entry.initiatorType === "script" || extension(entry, /\.js$/i));
    const styles = resources.filter((entry) => entry.initiatorType === "css" || entry.initiatorType === "link" && extension(entry, /\.css$/i));
    const fonts = resources.filter((entry) => extension(entry, /\.(?:woff2?|ttf|otf)$/i));
    const paints = Object.fromEntries(performance.getEntriesByType("paint").map((entry) => [entry.name, Math.round(entry.startTime)]));
    const vitals = window.__seoVitals;
    return {
      route: measuredRoute,
      finalUrl: location.href,
      title: document.title,
      navigation: {
        ttfb: Math.round(navigation.responseStart),
        domContentLoaded: Math.round(navigation.domContentLoadedEventEnd),
        load: Math.round(navigation.loadEventEnd),
        transferBytes: Math.round(navigation.transferSize),
        decodedBytes: Math.round(navigation.decodedBodySize),
      },
      paint: paints,
      vitals: {
        lcp: vitals.lcp === null ? null : Math.round(vitals.lcp),
        cls: Number(vitals.cls.toFixed(3)),
        inp: null,
        inpNote: "Unavailable without real-user interactions; lab proxy omitted.",
      },
      resources: {
        count: resources.length,
        transferBytes: sum(resources, "transferSize"),
        jsBytes: sum(scripts, "transferSize"),
        cssBytes: sum(styles, "transferSize"),
        imageBytes: sum(images, "transferSize"),
        fontBytes: sum(fonts, "transferSize"),
      },
      dom: {
        nodes: document.getElementsByTagName("*").length,
        htmlBytes: new TextEncoder().encode(document.documentElement.outerHTML).length,
      },
      longTasks: {
        count: vitals.longTasks.length,
        totalMs: Math.round(vitals.longTasks.reduce((total, value) => total + value, 0)),
      },
    };
  }, route));
  await page.close();
}

await context.close();
await browser.close();

const artifact = {
  generatedAt: new Date().toISOString(),
  baseUrl,
  buildMode: "next start production build",
  profile: {
    viewport: "390x844",
    deviceScaleFactor: 2,
    mobile: true,
    network: "unthrottled local loopback",
    cache: "shared context; new page per route",
    measurementBoundary: "load event plus 1250ms",
    externalRequests: "blocked to isolate first-party cost",
  },
  results,
};

await writeFile(`artifacts/performance-${label}.json`, `${JSON.stringify(artifact, null, 2)}\n`);
console.log(`[seo:perf] wrote ${results.length} routes to artifacts/performance-${label}.json`);

