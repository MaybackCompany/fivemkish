import { expect, test } from "@playwright/test";

const sessionToken = process.env.CLASSROOM_E2E_SESSION_TOKEN;

test.skip(!sessionToken, "CLASSROOM_E2E_SESSION_TOKEN is required");

test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => window.localStorage.setItem("cookie_consent", "rejected"));
  await context.addCookies([
    {
      name: "authjs.session-token",
      value: sessionToken ?? "",
      url: process.env.PROBE_BASE_URL ?? "http://localhost:3000",
    },
  ]);
});

test("instructor can reach course creation, scroll the outline, and choose every lesson type", async ({ page }) => {
  await page.goto("/en/classroom", { waitUntil: "commit" });

  const createCourse = page.getByRole("button", { name: "Create course", exact: true }).first();
  await createCourse.waitFor({ timeout: 30_000 });
  await expect(createCourse).toBeVisible();
  const editorButtons = page.getByRole("button", { name: "Open editor" });
  await expect(editorButtons.first()).toBeVisible();
  await editorButtons.nth(1).click();

  const outline = page.getByTestId("instructor-course-outline-scroll");
  await expect(outline).toBeVisible();
  const before = await outline.evaluate((element) => element.scrollTop);
  await outline.hover();
  await page.mouse.wheel(0, 700);
  await expect.poll(() => outline.evaluate((element) => element.scrollTop)).toBeGreaterThan(before);

  await outline.evaluate((element) => element.scrollTo({ top: 0 }));
  await outline.getByRole("button", { name: /^Add lesson to / }).first().click();
  const typeDialog = page.getByRole("dialog", { name: "Add content" });
  await expect(typeDialog).toBeVisible();
  for (const type of ["Video", "Embed", "PDF", "Quiz", "Code"]) {
    await expect(typeDialog.getByRole("button", { name: type, exact: true })).toBeVisible();
  }

  await typeDialog.getByRole("button", { name: "Quiz", exact: true }).click();
  await expect(page.getByLabel("Content type")).toHaveValue("quiz");
  await expect(page.getByRole("button", { name: "Create quiz", exact: true })).toBeVisible();

  await page.getByLabel("Lesson title").fill("Temporary quiz flow verification");
  const createdResponse = page.waitForResponse(
    (response) => response.url().endsWith("/api/classroom/admin/lessons") && response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Create quiz", exact: true }).click();
  const response = await createdResponse;
  expect(response.status()).toBe(201);
  const created = (await response.json()) as { id: string };

  try {
    const quizBuilder = page.getByRole("dialog", { name: "Quiz builder" });
    await expect(quizBuilder).toBeVisible();
    await quizBuilder.getByLabel("Prompt").fill("Which content type opened this builder?");
    await quizBuilder.getByRole("textbox", { name: "Answer 1", exact: true }).fill("Quiz");
    await quizBuilder.getByRole("textbox", { name: "Answer 2", exact: true }).fill("Video");
    await quizBuilder.getByRole("textbox", { name: "Answer 3", exact: true }).fill("PDF");
    await quizBuilder.getByRole("textbox", { name: "Answer 4", exact: true }).fill("Embed");
    await quizBuilder.getByLabel("Mark answer 1 correct").check();
    await expect(quizBuilder.getByRole("button", { name: "Add question" })).toBeVisible();
    const savedResponse = page.waitForResponse(
      (response) => response.url().endsWith("/api/classroom/admin/lessons/quiz") && response.request().method() === "PUT",
    );
    await quizBuilder.getByRole("button", { name: "Save quiz" }).click();
    expect((await savedResponse).status()).toBe(200);
    await expect(quizBuilder.getByText("Saved", { exact: true })).toBeVisible();
    await quizBuilder.getByRole("button", { name: "Close", exact: true }).first().click();
  } finally {
    const deleteStatus = await page.evaluate(async (lessonId) => {
      const result = await fetch(`/api/classroom/admin/lessons?id=${encodeURIComponent(lessonId)}`, { method: "DELETE" });
      return result.status;
    }, created.id);
    expect(deleteStatus).toBe(200);
  }

  const description = page.locator("[data-rich-text-editor]");
  await expect(description).toBeVisible();
  await expect(description).not.toContainText("<p>");
});

test("last lesson actions menu is portaled, collision-aware, and opens delete confirmation", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 520 });
  await page.goto("/en/classroom", { waitUntil: "commit" });

  await page.getByRole("button", { name: "Open editor" }).nth(1).click();
  const outline = page.getByTestId("instructor-course-outline-scroll");
  const firstPopulatedModule = outline.locator("section").filter({
    has: page.locator('button[aria-label^="Actions for "]'),
  }).first();
  const trigger = firstPopulatedModule.getByRole("button", { name: /^Actions for / }).last();
  await trigger.evaluate((element) => element.scrollIntoView({ block: "end" }));
  await trigger.click();

  const menu = page.getByRole("menu");
  const deleteItem = menu.getByRole("menuitem", { name: "Delete lesson" });
  await expect(menu).toBeVisible();
  await expect(deleteItem).toBeVisible();
  expect(await menu.evaluate((element) => element.closest('[data-testid="instructor-course-outline-scroll"]') === null)).toBe(true);

  const [triggerBox, menuBox] = await Promise.all([trigger.boundingBox(), menu.boundingBox()]);
  expect(triggerBox).not.toBeNull();
  expect(menuBox).not.toBeNull();
  expect(menuBox!.y).toBeGreaterThanOrEqual(0);
  expect(menuBox!.y + menuBox!.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  expect(menuBox!.y).toBeLessThan(triggerBox!.y);

  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();

  await trigger.click();
  await expect(menu).toBeVisible();
  await page.mouse.click(1000, 100);
  await expect(menu).toBeHidden();

  await trigger.click();
  await page.getByRole("menuitem", { name: "Delete lesson" }).click();
  const confirmation = page.getByRole("dialog", { name: "Delete lesson" });
  await expect(confirmation).toBeVisible();
  await confirmation.getByRole("button", { name: "Cancel" }).click();
  await expect(confirmation).toBeHidden();
});

