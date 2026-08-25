#!/usr/bin/env node

import { writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";
import {
  classifyExpectedEnvironment503,
  verifyRuntimeBuild,
} from "./lib/runtime-build.mjs";

const baseUrl = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const label = process.argv[3] ?? "after";
const routes = [
  "/",
  "/mistakes",
  "/for/server-owners",
  "/for/developers",
  "/plans/membership",
  "/plans/vip",
  "/plans/enterprise",
  "/blog",
  "/blog/7-day-fivem-server-launch-playbook",
  "/authors/kishi",
];
const buildEvidence = await verifyRuntimeBuild(baseUrl);
console.log(
  `[seo:perf] build ${buildEvidence.buildId} ${buildEvidence.localManifestFingerprint} (${buildEvidence.distDir})`,
);

const browser = await chromium.launch({
  headless: true,
  ...(process.env.QA_CHROME_PATH ? { executablePath: process.env.QA_CHROME_PATH } : {}),
});
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
});

await context.addInitScript(() => {
  window.__seoVitals = { lcp: null, lcpElement: null, cls: 0, longTasks: [] };
  new PerformanceObserver((list) => {
    const entries = list.getEntries();
    if (entries.length) {
      const entry = entries.at(-1);
      window.__seoVitals.lcp = entry.startTime;
      window.__seoVitals.lcpElement = entry.element ? {
        tag: entry.element.tagName,
        id: entry.element.id || null,
        className: typeof entry.element.className === "string" ? entry.element.className.slice(0, 160) : null,
        url: entry.url || null,
      } : null;
    }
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
  const consoleErrors = [];
  const runtimeErrors = [];
  const responseFailures = [];
  const environmentLimitations = [];
  const responseChecks = [];
  page.on("console", (message) => {
    if (
      message.type() === "error" &&
      !message.text().includes("ERR_BLOCKED_BY_CLIENT.Inspector") &&
      !/Failed to load resource: the server responded with a status of 503/.test(message.text())
    ) {
      consoleErrors.push(message.text().slice(0, 300));
    }
  });
  page.on("pageerror", (error) => runtimeErrors.push(error.message.slice(0, 300)));
  page.on("response", (response) => {
    if (response.status() < 400) return;
    responseChecks.push((async () => {
      const body = await response.text().catch(() => "");
      const failure = `${response.status()} ${response.url()}`;
      if (classifyExpectedEnvironment503({
        url: response.url(),
        status: response.status(),
        body,
        retryAfter: response.headers()["retry-after"] ?? null,
      })) {
        environmentLimitations.push(
          `${failure} — Request throttling is not configured; Retry-After ${response.headers()["retry-after"]}`,
        );
      } else {
        responseFailures.push(`${failure} — ${body.slice(0, 180)}`);
      }
    })());
  });
  const response = await page.goto(`${baseUrl}${route}`, { waitUntil: "load", timeout: 60_000 });
  const consent = page.getByRole("button", { name: "Essentials only" });
  if (await consent.isVisible().catch(() => false)) await consent.click();
  await page.waitForTimeout(1_250);
  await Promise.all(responseChecks);
  const measured = await page.evaluate((measuredRoute) => {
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
        lcpElement: vitals.lcpElement,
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
        imagesWithoutDimensions: [...document.images].filter((image) => !image.width || !image.height).length,
      },
      longTasks: {
        count: vitals.longTasks.length,
        totalMs: Math.round(vitals.longTasks.reduce((total, value) => total + value, 0)),
      },
    };
  }, route);
  await Promise.all(responseChecks);
  const residualFlags = [];
  if (measured.vitals.lcp !== null && measured.vitals.lcp > 2_500) {
    residualFlags.push({
      metric: "diagnosticLabLcp",
      observed: measured.vitals.lcp,
      threshold: 2_500,
      note: "Unthrottled local lab signal only; validate with field CWV after launch.",
    });
  }
  if (measured.resources.jsBytes > 500 * 1_024) {
    residualFlags.push({
      metric: "firstPartyJsTransferBytes",
      observed: measured.resources.jsBytes,
      threshold: 500 * 1_024,
      note: "Nonblocking release residual; reduce client JavaScript where measurement supports it.",
    });
  }
  results.push({
    ...measured,
    status: response?.status() ?? null,
    consoleErrors: [...new Set(consoleErrors)],
    runtimeErrors: [...new Set(runtimeErrors)],
    responseFailures: [...new Set(responseFailures)],
    environmentLimitations: [...new Set(environmentLimitations)],
    residualFlags,
  });
  await page.close();
}

await context.close();
await browser.close();

const artifact = {
  generatedAt: new Date().toISOString(),
  baseUrl,
  buildEvidence,
  buildMode: process.env.SEO_PERF_BUILD_MODE ?? "verified Next production build",
  profile: {
    kind: "diagnostic local lab profile; not field Core Web Vitals",
    viewport: "390x844",
    deviceScaleFactor: 2,
    mobile: true,
    network: "unthrottled local loopback",
    cache: "shared context; new page per route",
    measurementBoundary: "load event plus 1250ms",
    externalRequests: "blocked to isolate first-party cost",
    fieldCwv: "not measured",
  },
  residualFlags: results.flatMap((result) =>
    result.residualFlags.map((flag) => ({ route: result.route, ...flag })),
  ),
  results,
};

await writeFile(`artifacts/performance-${label}.json`, `${JSON.stringify(artifact, null, 2)}\n`);
console.log(`[seo:perf] wrote ${results.length} routes to artifacts/performance-${label}.json`);

const failures = results.filter((result) =>
  result.status !== 200 ||
  result.consoleErrors.length ||
  result.runtimeErrors.length ||
  result.responseFailures.length ||
  result.vitals.cls > 0.1 ||
  result.dom.imagesWithoutDimensions > 0
);
if (failures.length) {
  console.error(`[seo:perf] ${failures.length} performance/runtime gate failures`);
  console.error(JSON.stringify(failures.map((result) => ({
    route: result.route,
    status: result.status,
    cls: result.vitals.cls,
    imagesWithoutDimensions: result.dom.imagesWithoutDimensions,
    consoleErrors: result.consoleErrors,
    runtimeErrors: result.runtimeErrors,
    responseFailures: result.responseFailures,
  })), null, 2));
  process.exitCode = 1;
} else {
  console.log("[seo:perf] runtime, stability, and responsive-image gate passed");
  if (artifact.residualFlags.length) {
    console.warn(
      `[seo:perf] WARN ${artifact.residualFlags.length} nonblocking diagnostic residual(s); this is not a fully green field-CWV result`,
    );
  }
}
