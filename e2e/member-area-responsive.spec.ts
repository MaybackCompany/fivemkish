import { expect, test, type BrowserContext } from "@playwright/test";

const baseURL = process.env.PROBE_BASE_URL ?? "http://localhost:3012";
const sessionToken = process.env.CLASSROOM_E2E_SESSION_TOKEN;
const routes = ["/dashboard", "/classroom", "/toolkit", "/calendar", "/services"] as const;

test.skip(!sessionToken, "CLASSROOM_E2E_SESSION_TOKEN is required");

async function addSession(context: BrowserContext) {
  await context.addCookies([
    { name: "authjs.session-token", value: sessionToken ?? "", url: baseURL },
    { name: "qu_auth", value: "1", url: baseURL },
  ]);
}

test("member and service routes fit a 320px light viewport", async ({ browser }) => {
  test.setTimeout(120_000);
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 320, height: 780 },
    colorScheme: "light",
    reducedMotion: "reduce",
  });
  await context.addInitScript(() => {
    window.localStorage.setItem("theme", "light");
    window.localStorage.setItem("cookie_consent", "rejected");
  });
  await addSession(context);
  const page = await context.newPage();

  for (const path of routes) {
    await page.goto(path, { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("main").first()).toBeVisible({ timeout: 20_000 });
    await expect(page).not.toHaveURL(/sign-in/);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
      `${path} must not overflow horizontally`,
    ).toBe(true);
    await expect(page.locator("html")).not.toHaveClass(/dark/);
    expect(await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches)).toBe(true);
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => document.activeElement !== document.body)).toBe(true);
  }

  await context.close();
});

test("dashboard keeps intentional dark surfaces at 320px", async ({ browser }) => {
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 320, height: 780 },
    colorScheme: "dark",
    reducedMotion: "reduce",
  });
  await context.addInitScript(() => window.localStorage.setItem("theme", "dark"));
  await addSession(context);
  const page = await context.newPage();

  await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: /Welcome back/i })).toBeVisible({ timeout: 20_000 });
  await expect(page.locator("html")).toHaveClass(/dark/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= 320)).toBe(true);

  await context.close();
});
