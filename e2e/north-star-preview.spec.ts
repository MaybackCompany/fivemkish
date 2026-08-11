import { expect, test, type Page } from "@playwright/test";
import { join } from "node:path";

const enabled = process.env.NORTH_STAR_PREVIEW_E2E === "true";
const screenshotDir = process.env.NORTH_STAR_PREVIEW_SCREENSHOT_DIR;

const ROUTES = [
  { path: "/admin/north-star", marker: "North-star architecture preview" },
  { path: "/admin/north-star/server-owners", marker: "Stop guessing what to build, fix, or prioritize next" },
  { path: "/admin/north-star/developers", marker: "Build and ship a release-ready FiveM resource" },
  { path: "/admin/north-star/tebex-stores", marker: "Turn a Tebex catalogue into a more disciplined product operation" },
  { path: "/admin/north-star/pricing", marker: "Recommend one help level" },
] as const;

test.skip(!enabled, "Set NORTH_STAR_PREVIEW_E2E=true against an authorized preview server.");
test.describe.configure({ timeout: 120_000 });

async function expectSafePreview(page: Page, path: string, marker: string) {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const analyticsRequests: string[] = [];

  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("request", (request) => {
    if (/googletagmanager|google-analytics|posthog|opinly/i.test(request.url())) {
      analyticsRequests.push(request.url());
    }
  });

  const response = await page.goto(path, { waitUntil: "networkidle" });

  expect(response?.status()).toBe(200);
  await expect(page.getByText(marker, { exact: false }).first()).toBeVisible();
  await expect(page.locator("main h1")).toHaveCount(1);
  await expect(page.locator("main h1")).toBeVisible();
  await expect(page.locator('[data-nextjs-dialog], .vite-error-overlay')).toHaveCount(0);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /noindex.*nofollow|nofollow.*noindex/i,
  );
  await expect(page.locator('meta[name="googlebot"]')).toHaveAttribute(
    "content",
    /noindex.*nofollow|nofollow.*noindex/i,
  );
  await expect(page.locator(".ns-preview form")).toHaveCount(0);

  const invalidPreviewLinks = await page.locator(".ns-preview a").evaluateAll((links) =>
    links
      .map((link) => link.getAttribute("href") ?? "")
      .filter(
        (href) =>
          href !== "" &&
          !href.startsWith("#") &&
          !href.startsWith("/admin/north-star"),
      ),
  );
  expect(invalidPreviewLinks).toEqual([]);

  const missingLabelTargets = await page.locator("[aria-labelledby]").evaluateAll((elements) =>
    elements.flatMap((element) =>
      (element.getAttribute("aria-labelledby") ?? "")
        .split(/\s+/)
        .filter(Boolean)
        .filter((id) => !document.getElementById(id))
        .map((id) => ({ tag: element.tagName, id })),
    ),
  );
  expect(missingLabelTargets).toEqual([]);

  const headingJumps = await page.locator(".ns-preview-content h1, .ns-preview-content h2, .ns-preview-content h3, .ns-preview-content h4, .ns-preview-content h5, .ns-preview-content h6").evaluateAll((headings) => {
    const levels = headings.map((heading) => Number(heading.tagName.slice(1)));
    return levels.slice(1).filter((level, index) => level - levels[index] > 1);
  });
  expect(headingJumps).toEqual([]);

  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
  ).toBe(true);
  expect(await page.locator("body").innerText()).not.toHaveLength(0);
  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
  expect(analyticsRequests).toEqual([]);
}

for (const route of ROUTES) {
  test(`${route.path} renders as an inert protected desktop candidate`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await expectSafePreview(page, route.path, route.marker);

    if (screenshotDir) {
      const name = route.path === "/admin/north-star"
        ? "control-board"
        : route.path.split("/").at(-1) ?? "preview";
      await page.screenshot({ path: join(screenshotDir, `${name}-desktop.png`) });
    }
  });

  test(`${route.path} remains usable at a mobile viewport`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await expectSafePreview(page, route.path, route.marker);

    if (screenshotDir) {
      const name = route.path === "/admin/north-star"
        ? "control-board"
        : route.path.split("/").at(-1) ?? "preview";
      await page.screenshot({ path: join(screenshotDir, `${name}-mobile.png`) });
    }
  });
}

test("the role-aware selector is keyboard-operable and never emits a request", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const requests: string[] = [];
  page.on("request", (request) => {
    if (request.resourceType() === "fetch" || request.resourceType() === "xhr") {
      requests.push(request.url());
    }
  });

  await expectSafePreview(
    page,
    "/admin/north-star/pricing?path=store&help=guided",
    "Recommend one help level",
  );
  requests.length = 0;

  const advisory = page.getByRole("radio", { name: /senior business advice/i });
  await advisory.focus();
  await page.keyboard.press("Space");
  await expect(advisory).toBeChecked();
  await expect(page.getByText(/VIP Operator and Store Council 90-Day is the current hypothesis/i)).toBeVisible();
  expect(requests).toEqual([]);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
  ).toBe(true);

  if (screenshotDir) {
    await page.screenshot({ path: join(screenshotDir, "pricing-mobile-selected.png") });
  }
});

test("shared preview navigation remains keyboard reachable", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/admin/north-star", { waitUntil: "networkidle" });

  const skipLink = page.getByRole("link", { name: "Skip preview navigation" });
  await skipLink.focus();
  await expect(skipLink).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#north-star-preview-content")).toBeFocused();

  const developerLink = page.getByRole("link", { name: "Developers", exact: true });
  await developerLink.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/admin\/north-star\/developers$/);
  await expect(page.getByText(/Build and ship a release-ready FiveM resource/i)).toBeVisible();
  await expect(page.getByRole("link", { name: /Find creator fit/i })).toHaveAttribute(
    "href",
    "/admin/north-star/pricing?path=developer&help=guided",
  );
  await expect(page.getByRole("link", { name: "Preview my creator path" })).toHaveAttribute(
    "href",
    "/admin/north-star/pricing?path=developer&help=guided",
  );
});

test("preview UTM parameters never create production attribution", async ({ context, page }) => {
  await context.clearCookies();
  await page.goto("/admin/north-star?utm_source=internal-preview&utm_campaign=draft", {
    waitUntil: "networkidle",
  });

  expect((await context.cookies()).some(({ name }) => name === "qu_ft")).toBe(false);
  expect(await page.evaluate(() => localStorage.getItem("qu_ft"))).toBeNull();
});

test("the Server Owner artifact and preview CTA are keyboard-operable and inert", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const mutationRequests: string[] = [];
  page.on("request", (request) => {
    if (request.resourceType() === "fetch" || request.resourceType() === "xhr") {
      mutationRequests.push(request.url());
    }
  });

  await expectSafePreview(
    page,
    "/admin/north-star/server-owners",
    "Stop guessing what to build, fix, or prioritize next",
  );
  mutationRequests.length = 0;

  const previewNav = page.locator(".ns-preview-nav");
  await expect(previewNav.getByRole("link", { name: /Find server fit/i })).toHaveCount(0);
  await expect(previewNav.getByRole("link", { name: "Developers", exact: true })).toHaveCount(0);
  await expect(previewNav.getByRole("link", { name: "Tebex stores", exact: true })).toHaveCount(0);
  await expect(previewNav.getByText("Phase 1A focused test", { exact: true })).toBeVisible();

  const findings = page.getByRole("tab", { name: "Findings" });
  await findings.focus();
  await page.keyboard.press("Enter");
  await expect(findings).toHaveAttribute("aria-selected", "true");
  await expect(page.getByText("Two inventory bridges own the same item events")).toBeVisible();

  await page.keyboard.press("ArrowRight");
  const plan = page.getByRole("tab", { name: "Priority plan" });
  await expect(plan).toBeFocused();
  await expect(plan).toHaveAttribute("aria-selected", "true");
  await expect(page.getByText("Freeze the stack and capture one clean boot baseline.")).toBeVisible();

  const cta = page.getByRole("button", { name: "Get my Server X-Ray" }).first();
  await cta.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText(/No checkout opened/i).first()).toBeVisible();
  expect(mutationRequests).toEqual([]);
});

test("the Server Owner experiment keeps the current dark backdrop and fits 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/admin/north-star/server-owners", { waitUntil: "networkidle" });

  await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
  const darkBackground = await page.locator("body").evaluate(
    (element) => getComputedStyle(element).backgroundImage,
  );
  expect(darkBackground).toContain("quasar-signup-bg.jpg");

  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
  ).toBe(true);
  await expect(page.locator(".ns-server-experiment")).toBeVisible();
  await expect(page.getByText("Fictional sample Server X-Ray")).toBeVisible();
});

test("the Server Owner experiment preserves locale routing and long-copy containment", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });

  for (const locale of ["es", "fr", "de", "pt-BR"] as const) {
    await page.goto(`/${locale}/admin/north-star/server-owners`, {
      waitUntil: "networkidle",
    });
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    await expect(page.locator(".ns-server-experiment")).toHaveAttribute("lang", "en");
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Stop guessing what to build, fix, or prioritize next.",
      }),
    ).toBeVisible();
    expect(
      await page.evaluate(() =>
        document.documentElement.scrollWidth <= window.innerWidth + 1,
      ),
    ).toBe(true);
  }
});

test("trackpad-style wheel input scrolls the focused Server Owner experiment", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await page.goto("/admin/north-star/server-owners", { waitUntil: "networkidle" });

  const artifact = page.locator("#sample-xray");
  const initialTop = await artifact.evaluate(
    (element) => element.getBoundingClientRect().top,
  );
  await page.mouse.move(260, 620);
  for (let step = 0; step < 12; step += 1) {
    await page.mouse.wheel(0, 48);
  }
  await expect
    .poll(() => artifact.evaluate((element) => element.getBoundingClientRect().top))
    .toBeLessThan(initialTop - 50);
});

test("trackpad-style wheel input scrolls the shared preview shell", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 700 });
  await page.goto("/admin/north-star", { waitUntil: "networkidle" });

  const footer = page.locator(".ns-preview-footer");
  await expect(footer).toBeAttached();

  const initialTop = await footer.evaluate((element) => element.getBoundingClientRect().top);
  const viewportHeight = await page.evaluate(() => window.innerHeight);
  expect(initialTop).toBeGreaterThan(viewportHeight);

  await page.mouse.move(720, 600);
  for (let step = 0; step < 12; step += 1) {
    await page.mouse.wheel(0, 48);
  }

  await expect
    .poll(() => footer.evaluate((element) => element.getBoundingClientRect().top))
    .toBeLessThan(initialTop - 50);
});

test("trackpad-style wheel input scrolls the open mobile admin navigation", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await page.goto("/admin/north-star", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Open navigation" }).click();

  const navigation = page.locator(".crmx-nav");
  await expect(navigation).toBeVisible();

  const dimensions = await navigation.evaluate((element) => ({
    clientHeight: element.clientHeight,
    scrollHeight: element.scrollHeight,
  }));
  expect(dimensions.scrollHeight).toBeGreaterThan(dimensions.clientHeight);

  await navigation.hover();
  for (let step = 0; step < 12; step += 1) {
    await page.mouse.wheel(0, 48);
  }

  await expect
    .poll(() => navigation.evaluate((element) => element.scrollTop))
    .toBeGreaterThan(50);
});

