import { expect, test } from "@playwright/test";

const route = "/checkup";

test("the focused plan finder routes guidance to the VIP plan without a score", async ({ page }) => {
  await page.goto(route);

  for (const answer of [
    "A FiveM server",
    "I am building it now",
    "QBCore",
    "I do not know what to build next",
    "I want private guidance while I build",
    "Prepare the server for launch",
  ]) {
    await page.getByRole("button", { name: answer }).click();
  }

  const primary = page.locator('[data-checkup-primary="true"]');
  await expect(primary).toHaveAttribute("href", "/plans/vip?path=server_owner&source=checkup");
  await expect(page.getByRole("heading", { name: "VIP", exact: true })).toBeVisible();
  await expect(page.getByText(/planning score|0 to 100/i)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Edit answers" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Start again" })).toBeVisible();
});

for (const viewport of [
  { width: 390, height: 844 },
  { width: 768, height: 900 },
  { width: 1440, height: 900 },
]) {
  test(`keeps the first question visible at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(route);

    const question = page.getByRole("heading", { name: "What are you building?" });
    await expect(question).toBeVisible();
    const box = await question.boundingBox();
    expect(box?.y).toBeLessThan(viewport.height);

    await page.keyboard.press("Tab");
    await expect(page.locator(":focus-visible")).toBeVisible();
  });
}

test("remains usable at 200 percent zoom", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 900 });
  await page.goto(route);
  await page.evaluate(() => { document.documentElement.style.zoom = "2"; });

  const firstChoice = page.getByRole("button", { name: "A FiveM server" });
  await firstChoice.scrollIntoViewIfNeeded();
  await expect(firstChoice).toBeVisible();
  const box = await firstChoice.boundingBox();
  expect(box?.height).toBeGreaterThanOrEqual(44);
});
