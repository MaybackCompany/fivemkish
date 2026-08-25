import { mkdirSync, writeFileSync } from "node:fs";
import { chromium, type Page, type Response } from "@playwright/test";
import {
  classifyExpectedEnvironment503,
  verifyRuntimeBuild,
} from "./lib/runtime-build.mjs";
import { indexablePublicPages } from "../src/lib/public-page-registry";

const origin = process.env.QA_ORIGIN ?? "http://127.0.0.1:3012";
const evidenceDir = "docs/audits/browser-evidence";
const reportPath = "docs/audits/CLEAN-LAUNCH-BROWSER-QA.json";

const publicRoutes = [...new Set([
  ...indexablePublicPages().map(({ path }) => path),
  "/blog/7-day-fivem-server-launch-playbook",
  "/apply",
  "/audit",
  "/checkup",
  "/mistakes",
  "/server-xray",
])] as const;

const operationalRoutes = [
  "/checkout?tier=pro&billing=yearly&path=server_owner&source=qa",
  "/sign-in",
  "/sign-up",
] as const;

const visualAcceptanceRoutes = [
  "/plans/membership",
  "/checkout?tier=pro&billing=yearly&path=server_owner&source=qa",
  "/sign-up",
  "/blog",
  "/blog/7-day-fivem-server-launch-playbook",
] as const;

const protectedRoutes = ["/dashboard", "/account", "/admin"] as const;

interface RouteResult {
  requested: string;
  finalUrl: string;
  status: number | null;
  h1: string[];
  mainCount: number;
  overflowPx: number;
  missingControlNames: number;
  unlabeledFields: number;
  missingImageAlt: number;
  theme: string;
  pageError: boolean;
  consoleErrors: string[];
  runtimeErrors: string[];
  responseFailures: string[];
  environmentLimitations: string[];
  templates: string[];
}

interface TelemetryResult {
  consoleErrors: string[];
  runtimeErrors: string[];
  responseFailures: string[];
  environmentLimitations: string[];
}

function startTelemetry(page: Page) {
  const consoleErrors: string[] = [];
  const runtimeErrors: string[] = [];
  const responseFailures: string[] = [];
  const environmentLimitations: string[] = [];
  const responseChecks: Promise<void>[] = [];
  const onConsole = (message: { type(): string; text(): string }) => {
    if (
      message.type() === "error" &&
      !message.text().includes("favicon") &&
      !/Failed to load resource: the server responded with a status of 503/.test(message.text())
    ) {
      consoleErrors.push(message.text().slice(0, 240));
    }
  };
  const onPageError = (error: Error) => runtimeErrors.push(error.message.slice(0, 240));
  const onResponse = (response: Response) => {
    if (response.status() < 400) return;
    responseChecks.push((async () => {
      const body = await response.text().catch(() => "");
      const failure = `${response.status()} ${response.url()}`;
      const retryAfter = response.headers()["retry-after"] ?? null;
      if (classifyExpectedEnvironment503({
        url: response.url(),
        status: response.status(),
        body,
        retryAfter,
      })) {
        environmentLimitations.push(
          `${failure} — Request throttling is not configured; Retry-After ${retryAfter}`,
        );
      } else {
        responseFailures.push(`${failure} — ${body.slice(0, 180)}`);
      }
    })());
  };
  page.on("console", onConsole);
  page.on("pageerror", onPageError);
  page.on("response", onResponse);

  return async (): Promise<TelemetryResult> => {
    await page.waitForTimeout(150);
    let consumed = 0;
    while (consumed < responseChecks.length) {
      const pending = responseChecks.slice(consumed);
      consumed = responseChecks.length;
      await Promise.all(pending);
    }
    page.off("console", onConsole);
    page.off("pageerror", onPageError);
    page.off("response", onResponse);
    return {
      consoleErrors: [...new Set(consoleErrors)],
      runtimeErrors: [...new Set(runtimeErrors)],
      responseFailures: [...new Set(responseFailures)],
      environmentLimitations: [...new Set(environmentLimitations)],
    };
  };
}

async function inspect(
  page: Page,
  route: string,
  screenshotPath?: string,
): Promise<RouteResult> {
  const finishTelemetry = startTelemetry(page);
  const response = await page.goto(`${origin}${route}`, { waitUntil: "domcontentloaded", timeout: 20_000 });
  await page.locator("body").waitFor({ state: "visible" });
  await page.waitForTimeout(150);

  const result = await page.evaluate(`(() => {
    const visible = (element) => {
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return rect.width > 0 && rect.height > 0 && style.display !== "none" && style.visibility !== "hidden";
    };
    const controlName = (element) =>
      element.getAttribute("aria-label") ||
      element.getAttribute("aria-labelledby") ||
      element.textContent ||
      element.getAttribute("value") ||
      "";
    const controls = [...document.querySelectorAll("button,[role=button]")].filter(visible);
    const fields = [...document.querySelectorAll("input:not([type=hidden]),select,textarea")].filter(visible);

    return {
      h1: [...document.querySelectorAll("h1")]
        .filter(visible)
        .map((heading) => heading.textContent?.trim().replace(/\\s+/g, " ") ?? ""),
      mainCount: document.querySelectorAll("main").length,
      overflowPx: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
      missingControlNames: controls.filter((element) => !controlName(element).trim()).length,
      unlabeledFields: fields.filter((element) => {
        const id = element.id;
        return !element.getAttribute("aria-label") &&
          !element.getAttribute("aria-labelledby") &&
          !element.closest("label") &&
          !(id && document.querySelector('label[for="' + CSS.escape(id) + '"]'));
      }).length,
      missingImageAlt: [...document.querySelectorAll("img")]
        .filter((image) => !image.hasAttribute("alt")).length,
      theme: document.documentElement.dataset.theme || "",
      pageError: /application error|internal server error|this site can.t be reached/i.test(document.body.innerText),
      templates: [...document.querySelectorAll("[data-template],[data-auth-template]")]
        .map((element) => element.getAttribute("data-template") || element.getAttribute("data-auth-template") || "")
        .filter(Boolean),
    };
  })()`) as Omit<RouteResult, "requested" | "finalUrl" | "status" | "consoleErrors" | "runtimeErrors" | "responseFailures" | "environmentLimitations">;
  const consent = page.getByRole("button", { name: "Essentials only" });
  if (await consent.isVisible().catch(() => false)) await consent.click();
  await page.waitForTimeout(150);
  if (screenshotPath) {
    await prepareScreenshot(page);
    await page.screenshot({ path: screenshotPath, fullPage: true });
  }
  const telemetry = await finishTelemetry();

  return {
    requested: route,
    finalUrl: page.url(),
    status: response?.status() ?? null,
    ...result,
    ...telemetry,
  };
}

async function prepareScreenshot(page: Page) {
  await page.locator("img").evaluateAll((images) => {
    for (const image of images) if (image instanceof HTMLImageElement) image.loading = "eager";
  });
  await page.waitForTimeout(300);
}

function evidenceScreenshotPath(
  route: string,
  viewport: string,
  theme: "light" | "dark",
): string | undefined {
  if (!(visualAcceptanceRoutes as readonly string[]).includes(route)) return undefined;
  const label = route.startsWith("/checkout")
    ? "checkout"
    : route === "/sign-up"
      ? "sign-up"
      : route === "/blog"
        ? "blog"
        : route.startsWith("/blog/")
          ? "article"
          : "plans-membership";
  return `${evidenceDir}/${label}-${viewport}-${theme}.png`;
}

async function verifyDesktopNavbar(page: Page) {
  const finishTelemetry = startTelemetry(page);
  await page.goto(origin, { waitUntil: "domcontentloaded", timeout: 20_000 });
  await page.waitForTimeout(500);
  const consent = page.getByRole("button", { name: "Essentials only" });
  if (await consent.isVisible().catch(() => false)) await consent.click();
  const trigger = page.getByRole("button", { name: "Product" }).first();
  await trigger.click();
  await page.waitForTimeout(150);
  const open = await trigger.getAttribute("data-state");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(100);
  const focusedAfterEscape = await page.evaluate(
    `document.activeElement?.textContent?.trim() === "Product"`,
  );
  return { open, focusedAfterEscape, ...(await finishTelemetry()) };
}

async function verifyMobileNavbar(page: Page) {
  const finishTelemetry = startTelemetry(page);
  await page.goto(origin, { waitUntil: "domcontentloaded", timeout: 20_000 });
  await page.waitForTimeout(500);
  const consent = page.getByRole("button", { name: "Essentials only" });
  if (await consent.isVisible().catch(() => false)) await consent.click();
  const trigger = page.getByRole("button", { name: "Open Menu" });
  await trigger.click();
  await page.waitForTimeout(150);
  const lockedWhileOpen = await page.evaluate(`document.body.style.overflow === "hidden"`);
  const focusedInsideMenu = await page.evaluate(
    `Boolean(document.activeElement?.closest("#public-mobile-navigation"))`,
  );
  await page.keyboard.press("Tab");
  const tabStayedInHeader = await page.evaluate(
    `Boolean(document.activeElement?.closest("header")) && document.activeElement?.getClientRects().length > 0`,
  );
  await page.keyboard.press("Escape");
  await page.waitForTimeout(100);
  await page.getByRole("button", { name: "Open Menu" }).waitFor();
  const focusedAfterEscape = await page.evaluate(
    `document.activeElement?.getAttribute("aria-label") === "Open Menu"`,
  );
  return {
    lockedWhileOpen,
    focusedInsideMenu,
    tabStayedInHeader,
    focusedAfterEscape,
    ...(await finishTelemetry()),
  };
}

async function main() {
  mkdirSync(evidenceDir, { recursive: true });
  const buildEvidence = await verifyRuntimeBuild(origin);
  console.log(
    `[browser-qa] build ${buildEvidence.buildId} ${buildEvidence.localManifestFingerprint} (${buildEvidence.distDir})`,
  );
  const browser = await chromium.launch({
    headless: true,
    ...(process.env.QA_CHROME_PATH ? { executablePath: process.env.QA_CHROME_PATH } : {}),
  });
  const report: Record<string, unknown> = {
    generatedAt: new Date().toISOString(),
    origin,
    buildEvidence,
    note: "Secretless local evidence. Protected routes are expected to redirect to sign-in.",
  };

  for (const viewport of [
    { name: "desktop", width: 1440, height: 1000 },
    { name: "mobile", width: 390, height: 844 },
  ]) {
    const context = await browser.newContext({
      viewport: { width: viewport.width, height: viewport.height },
      reducedMotion: "reduce",
      colorScheme: "light",
    });
    const light = [];
    for (const route of [...publicRoutes, ...operationalRoutes, ...protectedRoutes]) {
      const page = await context.newPage();
      const result = await inspect(
        page,
        route,
        evidenceScreenshotPath(route, viewport.name, "light"),
      );
      light.push(result);
      await page.close();
    }

    const dark = [];
    for (const route of visualAcceptanceRoutes) {
      const page = await context.newPage();
      await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
      await page.addInitScript(`(() => {
        localStorage.setItem("qu-theme", "dark");
      })()`);
      dark.push(await inspect(
        page,
        route,
        evidenceScreenshotPath(route, viewport.name, "dark"),
      ));
      await page.close();
    }

    const navigationPage = await context.newPage();

    report[viewport.name] = {
      light,
      dark,
      navbar: viewport.name === "desktop"
        ? await verifyDesktopNavbar(navigationPage)
        : await verifyMobileNavbar(navigationPage),
    };
    await navigationPage.close();
    await context.close();
  }

  await browser.close();
  writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");

  const routeResults = ["desktop", "mobile"].flatMap((viewport) => {
    const entry = report[viewport] as { light: RouteResult[]; dark: RouteResult[] };
    return [...entry.light, ...entry.dark];
  });
  const publicAndOperational = routeResults.filter(
    (result) => !protectedRoutes.some((route) => result.requested === route),
  );
  const failures = publicAndOperational.filter((result) =>
    result.pageError ||
    (result.status !== null && result.status >= 400) ||
    result.consoleErrors.length > 0 ||
    result.runtimeErrors.length > 0 ||
    result.responseFailures.length > 0 ||
    result.overflowPx > 1 ||
    result.h1.length !== 1 ||
    result.mainCount < 1 ||
    result.missingControlNames > 0 ||
    result.unlabeledFields > 0 ||
    result.missingImageAlt > 0,
  );
  const protectedFailures = routeResults.filter((result) => {
    const requested = protectedRoutes.find((route) => result.requested === route);
    if (!requested) return false;
    const destination = new URL(result.finalUrl);
    return destination.origin !== new URL(origin).origin ||
      destination.pathname !== "/sign-in" ||
      destination.searchParams.get("callbackUrl") !== requested ||
      destination.searchParams.size !== 1 ||
      destination.hash !== "";
  });
  const darkThemeFailures = ["desktop", "mobile"].flatMap((viewport) =>
    (report[viewport] as { dark: RouteResult[] }).dark,
  ).filter((result) => result.theme !== "dark");
  const templateFailures = routeResults.filter((result) => {
    const expected = result.requested.startsWith("/checkout")
      ? "designmd-compact-checkout"
      : result.requested === "/sign-up"
        ? "login-blocks-5"
        : result.requested === "/blog"
          ? "blog-blocks-4"
          : result.requested.startsWith("/blog/")
            ? "grid-2-blog-article-one"
            : null;
    return expected ? !result.templates.includes(expected) : false;
  });
  const desktopNav = (report.desktop as {
    navbar: TelemetryResult & { open: string | null; focusedAfterEscape: boolean };
  }).navbar;
  const mobileNav = (report.mobile as {
    navbar: TelemetryResult & {
      lockedWhileOpen: boolean;
      focusedInsideMenu: boolean;
      tabStayedInHeader: boolean;
      focusedAfterEscape: boolean;
    };
  }).navbar;
  const navTelemetryFailures = [desktopNav, mobileNav].filter((navbar) =>
    navbar.consoleErrors.length ||
    navbar.runtimeErrors.length ||
    navbar.responseFailures.length
  );

  if (
    failures.length ||
    protectedFailures.length ||
    darkThemeFailures.length ||
    templateFailures.length ||
    navTelemetryFailures.length ||
    desktopNav.open !== "open" ||
    !desktopNav.focusedAfterEscape ||
    !mobileNav.lockedWhileOpen ||
    !mobileNav.focusedInsideMenu ||
    !mobileNav.tabStayedInHeader ||
    !mobileNav.focusedAfterEscape
  ) {
    console.error(JSON.stringify({ failures, protectedFailures, darkThemeFailures, templateFailures, navTelemetryFailures, desktopNav, mobileNav }, null, 2));
    process.exitCode = 1;
    return;
  }

  console.log(`Browser QA passed ${routeResults.length} route/theme/viewport observations.`);
  console.log(`Evidence: ${reportPath}`);
}

void main();
