import { expect, test, type Browser, type BrowserContext } from "@playwright/test";

const baseURL = process.env.PROBE_BASE_URL ?? "http://127.0.0.1:3011";
const adminToken = process.env.CLASSROOM_E2E_ADMIN_SESSION_TOKEN;
const studentToken = process.env.CLASSROOM_E2E_STUDENT_SESSION_TOKEN;

test.skip(!adminToken || !studentToken, "Classroom admin and student E2E sessions are required");

async function authenticatedContext(
  browser: Browser,
  token: string,
  viewport = { width: 1440, height: 900 },
): Promise<BrowserContext> {
  const context = await browser.newContext({ baseURL, viewport });
  await context.addInitScript(() => window.localStorage.setItem("cookie_consent", "rejected"));
  await context.addCookies([{ name: "authjs.session-token", value: token, url: baseURL }]);
  return context;
}

test("student and preview render Loom immediately without editor controls", async ({ browser }) => {
  const student = await authenticatedContext(browser, studentToken!);
  const studentPage = await student.newPage();
  await studentPage.goto("/en/classroom/classroom-acceptance-test?lesson=acceptance-loom", { waitUntil: "domcontentloaded" });

  const loom = studentPage.locator('iframe[title="Immediate Loom player"]');
  await expect(loom).toBeVisible();
  await expect(loom).toHaveAttribute("src", /https:\/\/www\.loom\.com\/embed\//);
  await expect(studentPage.getByText("The embedded player is present as soon as this lesson loads.")).toBeVisible();
  await expect(studentPage.getByRole("button", { name: /upload|delete|save lesson|open quiz builder/i })).toHaveCount(0);
  await expect(studentPage.getByText("Student preview", { exact: false })).toHaveCount(0);
  await studentPage.screenshot({ path: "backups/classroom-experience-20260716-210025/student-loom-1440.png" });
  await student.close();

  const admin = await authenticatedContext(browser, adminToken!);
  const previewPage = await admin.newPage();
  await previewPage.goto("/en/classroom/manage/preview/classroom-acceptance-test?lesson=acceptance-loom", { waitUntil: "domcontentloaded" });
  await expect(previewPage.getByRole("main").locator('iframe[title="Immediate Loom player"]').first()).toBeVisible();
  await expect(previewPage.getByText("Student preview", { exact: false })).toBeVisible();
  await expect(previewPage.getByRole("button", { name: /upload|delete|save lesson|open quiz builder/i })).toHaveCount(0);
  await admin.close();
});

test("instructor uploads a persistent course image and saves a public HTTPS embed", async ({ browser }) => {
  test.setTimeout(120_000);
  const admin = await authenticatedContext(browser, adminToken!);
  const page = await admin.newPage();
  const suffix = Date.now().toString(36);
  const slug = `temporary-media-${suffix}`;
  let courseId: string | null = null;
  let assetId: string | null = null;

  try {
    await page.goto("/en/classroom", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Create course", exact: true }).first().click();
    const dialog = page.getByRole("dialog", { name: "New course" });
    await dialog.getByLabel("Title").fill(`Temporary media ${suffix}`);
    await dialog.getByLabel("Slug").fill(slug);

    const uploadResponse = page.waitForResponse(
      (response) => response.url().endsWith("/api/classroom/media/upload") && response.request().method() === "POST",
    );
    await dialog.locator('input[type="file"][accept="image/png,image/jpeg,image/webp"]')
      .setInputFiles("public/images/banners/academybanner.png");
    const uploaded = await uploadResponse;
    expect(uploaded.status()).toBe(201);
    assetId = ((await uploaded.json()) as { asset: { id: string } }).asset.id;
    await expect(dialog.getByLabel("Cover image URL")).toHaveValue(`/api/classroom/media/${assetId}`);

    const createResponse = page.waitForResponse(
      (response) => response.url().endsWith("/api/classroom/admin/courses") && response.request().method() === "POST",
    );
    await dialog.getByRole("button", { name: "Create course", exact: true }).click();
    const created = await createResponse;
    expect(created.status()).toBe(201);
    courseId = ((await created.json()) as { id: string }).id;

    const moduleResponse = await admin.request.post("/api/classroom/admin/modules", {
      data: { courseId, title: "Resources" },
    });
    expect(moduleResponse.status()).toBe(201);
    const moduleId = ((await moduleResponse.json()) as { id: string }).id;
    const embedUrl = "https://docs.fivem.net/docs/scripting-manual/introduction/";
    const lessonResponse = await admin.request.post("/api/classroom/admin/lessons", {
      data: {
        moduleId,
        title: "FiveM documentation embed",
        contentType: "embed",
        embedUrl,
      },
    });
    expect(lessonResponse.status()).toBe(201);
    const lessonId = ((await lessonResponse.json()) as { id: string }).id;

    await page.goto(`/en/classroom/manage/preview/${slug}?lesson=${lessonId}`, { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("main").locator('iframe[title="FiveM documentation embed"]'))
      .toHaveAttribute("src", embedUrl);
    expect((await admin.request.get(`/api/classroom/media/${assetId}`)).status()).toBe(200);
  } finally {
    if (courseId) {
      expect((await admin.request.delete(`/api/classroom/admin/courses?courseId=${courseId}`)).status()).toBe(200);
      expect((await admin.request.delete(`/api/classroom/admin/courses?courseId=${courseId}&hard=true`)).status()).toBe(200);
    }
    if (assetId) expect((await admin.request.get(`/api/classroom/media/${assetId}`)).status()).toBe(404);
    await admin.close();
  }
});

test("protected PDF renders for a student and remains inaccessible without a session", async ({ browser }) => {
  const student = await authenticatedContext(browser, studentToken!, { width: 800, height: 900 });
  const page = await student.newPage();
  await page.goto("/en/classroom/classroom-acceptance-test?lesson=acceptance-pdf", { waitUntil: "networkidle" });

  const viewer = page.getByLabel(/Page 1 of \d+ for Protected PDF viewer/);
  await expect(viewer).toBeVisible();
  await expect(page.getByRole("button", { name: "Zoom in PDF" })).toBeVisible();
  await expect(page.getByLabel("PDF page number")).toHaveValue("1");
  await expect(page.getByRole("link", { name: "Open PDF" })).toHaveAttribute("target", "_blank");
  await expect(page.getByText("The PDF viewer could not load")).toHaveCount(0);

  const response = await student.request.get("/api/classroom/media/cmrnurq4c00078otjbngteh4f", {
    headers: { Range: "bytes=0-3" },
  });
  expect(response.status()).toBe(206);
  expect(response.headers()["content-type"]).toBe("application/pdf");
  expect(response.headers()["x-frame-options"]).toBe("SAMEORIGIN");
  expect(response.headers()["content-range"]).toMatch(/^bytes 0-3\//);
  await page.screenshot({ path: "backups/classroom-experience-20260716-210025/student-pdf-800.png" });
  await student.close();

  const anonymous = await browser.newContext({ baseURL });
  expect((await anonymous.request.get("/api/classroom/media/cmrnurq4c00078otjbngteh4f")).status()).toBe(401);
  await anonymous.close();
});

test("student quiz is server graded and editor mutations remain forbidden", async ({ browser }) => {
  const student = await authenticatedContext(browser, studentToken!, { width: 390, height: 844 });
  const page = await student.newPage();

  const initial = await student.request.get("/api/lessons/acceptance-missing/quiz");
  expect(initial.status()).toBe(404);

  await page.goto("/en/classroom/classroom-acceptance-test?lesson=acceptance-quiz", { waitUntil: "networkidle" });
  const quizResponse = await student.request.get(
    await page.evaluate(async () => {
      const course = await fetch("/api/courses/classroom-acceptance-test?view=student").then((response) => response.json());
      const lesson = course.modules.flatMap((module: { lessons: Array<{ id: string; slug: string | null }> }) => module.lessons)
        .find((candidate: { slug: string | null }) => candidate.slug === "acceptance-quiz");
      return `/api/lessons/${lesson.id}/quiz`;
    }),
  );
  const safePayload = await quizResponse.json();
  expect(JSON.stringify(safePayload)).not.toContain("correct");
  expect(JSON.stringify(safePayload)).not.toContain("explanation");

  async function answerCurrentQuestion(): Promise<void> {
    if (await page.getByText("Where are answers graded?", { exact: false }).isVisible()) {
      await page.getByRole("radio", { name: "Server", exact: true }).check();
    } else {
      await page.getByRole("radio", { name: "Student", exact: true }).check();
    }
  }

  await answerCurrentQuestion();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await answerCurrentQuestion();
  await page.getByRole("button", { name: "Submit answers" }).click();
  await expect(page.getByText("2/2 correct")).toBeVisible();
  await expect(page.getByText("Perfect score", { exact: false })).toBeVisible();
  await page.screenshot({ path: "backups/classroom-experience-20260716-210025/student-quiz-390.png" });

  const mutation = await student.request.post("/api/classroom/admin/lessons", {
    data: { moduleId: "forbidden", title: "Forbidden", contentType: "video" },
  });
  expect(mutation.status()).toBe(403);
  await student.close();
});

test("long quiz builder scrolls internally, saves reorder, and reopens persisted", async ({ browser }) => {
  const admin = await authenticatedContext(browser, adminToken!, { width: 1366, height: 768 });
  const page = await admin.newPage();
  await page.goto("/en/classroom", { waitUntil: "networkidle" });

  const card = page.locator("li").filter({ hasText: "Classroom acceptance course" }).first();
  await card.getByRole("button", { name: "Open editor" }).click();
  const outline = page.getByTestId("instructor-course-outline-scroll");
  await outline.getByText("Server graded quiz", { exact: true }).click();
  await page.getByRole("button", { name: "Open quiz builder" }).click();

  const dialog = page.getByRole("dialog", { name: "Quiz builder" });
  await expect(dialog).toBeVisible();
  const promptInputs = dialog.getByLabel("Prompt");
  await expect(promptInputs).toHaveCount(2);
  const initialPrompts = await promptInputs.evaluateAll(
    (inputs) => inputs.map((input) => (input as HTMLInputElement).value),
  );
  expect(initialPrompts).toHaveLength(2);
  await promptInputs.first().fill("");
  await dialog.getByRole("button", { name: "Save quiz" }).click();
  await expect(dialog.getByText("Enter a question prompt.", { exact: true })).toBeVisible();
  await promptInputs.first().fill(initialPrompts[0]);
  await expect(page.locator("body")).toHaveCSS("overflow", "hidden");
  const scrollRegion = dialog.locator("[data-lenis-prevent]");
  await dialog.getByRole("button", { name: "Add question" }).click();
  await dialog.getByRole("button", { name: "Add question" }).click();
  await dialog.getByRole("button", { name: "Add question" }).click();
  expect(await scrollRegion.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);
  await expect(dialog.getByRole("button", { name: "Save quiz" })).toBeVisible();

  await dialog.getByRole("button", { name: "Close", exact: true }).first().click();
  const discard = page.getByRole("dialog", { name: "Discard quiz changes?" });
  await expect(discard).toBeVisible();
  await discard.getByRole("button", { name: "Discard changes" }).click();
  await expect(dialog).toBeHidden();

  await page.getByRole("button", { name: "Open quiz builder" }).click();
  await expect(dialog).toBeVisible();

  await dialog.getByRole("button", { name: "Move question 1 down" }).click();
  await dialog.getByRole("button", { name: "Save quiz" }).click();
  await expect(dialog.getByText("Saved", { exact: true })).toBeVisible();
  await page.screenshot({ path: "backups/classroom-experience-20260716-210025/quiz-builder-1366.png" });
  await dialog.getByRole("button", { name: "Close", exact: true }).first().click();
  await expect(dialog).toBeHidden();

  await page.getByRole("button", { name: "Open quiz builder" }).click();
  await expect(page.getByRole("dialog", { name: "Quiz builder" }).getByLabel("Prompt").first()).toHaveValue(initialPrompts[1]);
  await admin.close();
});

test("wide editor guards unsaved navigation and does not mix lesson state", async ({ browser }) => {
  const admin = await authenticatedContext(browser, adminToken!, { width: 1920, height: 1080 });
  const page = await admin.newPage();
  await page.goto("/en/classroom", { waitUntil: "networkidle" });

  const card = page.locator("li").filter({ hasText: "Classroom acceptance course" }).first();
  await card.getByRole("button", { name: "Open editor" }).click();
  const outline = page.getByTestId("instructor-course-outline-scroll");
  await outline.getByText("Immediate Loom player", { exact: true }).click();
  const title = page.getByLabel("Lesson title");
  await expect(title).toHaveValue("Immediate Loom player");
  await title.fill("Unsaved Loom title");

  const dismissDialog = page.waitForEvent("dialog");
  const blockedNavigation = outline.getByText("Protected PDF viewer", { exact: true }).click();
  const firstDialog = await dismissDialog;
  expect(firstDialog.message()).toContain("unsaved");
  await firstDialog.dismiss();
  await blockedNavigation;
  await expect(title).toHaveValue("Unsaved Loom title");

  const acceptDialog = page.waitForEvent("dialog");
  const allowedNavigation = outline.getByText("Protected PDF viewer", { exact: true }).click();
  await (await acceptDialog).accept();
  await allowedNavigation;
  await expect(page.getByLabel("Lesson title")).toHaveValue("Protected PDF viewer");
  await expect(page.getByLabel("Lesson title")).not.toHaveValue("Unsaved Loom title");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await admin.close();
});

test("instructor creates a PDF lesson, uploads persistently, previews it, and cleanup removes the asset", async ({ browser }) => {
  test.setTimeout(120_000);
  const admin = await authenticatedContext(browser, adminToken!, { width: 1440, height: 900 });
  const page = await admin.newPage();
  let lessonId: string | null = null;
  let assetId: string | null = null;

  try {
    await page.goto("/en/classroom", { waitUntil: "networkidle" });
    const cookieDialog = page.getByRole("dialog", { name: "Cookie consent" });
    if (await cookieDialog.isVisible()) {
      await cookieDialog.getByRole("button", { name: "Essentials only" }).click();
    }
    const card = page.locator("li").filter({ hasText: "Classroom acceptance course" }).first();
    await card.getByRole("button", { name: "Open editor" }).click();
    const outline = page.getByTestId("instructor-course-outline-scroll");
    await outline.getByRole("button", { name: /^Add lesson to Acceptance chapter$/ }).click();
    await page.getByRole("dialog", { name: "Add content" }).getByRole("button", { name: "PDF", exact: true }).click();
    await page.getByLabel("Lesson title").fill("Temporary PDF upload verification");

    const createdResponse = page.waitForResponse(
      (response) => response.url().endsWith("/api/classroom/admin/lessons") && response.request().method() === "POST",
    );
    await page.getByRole("button", { name: "Add lesson", exact: true }).click();
    const created = await createdResponse;
    expect(created.status()).toBe(201);
    lessonId = ((await created.json()) as { id: string }).id;
    await expect(page.getByRole("button", { name: "Save lesson" })).toBeVisible();

    const uploadedResponse = page.waitForResponse(
      (response) => response.url().endsWith("/api/classroom/media/upload") && response.request().method() === "POST",
    );
    await page.locator('input[type="file"][accept="application/pdf"]').setInputFiles("e2e/fixtures/classroom-verification.pdf");
    const uploaded = await uploadedResponse;
    expect(uploaded.status()).toBe(201);
    assetId = ((await uploaded.json()) as { asset: { id: string } }).asset.id;
    await expect(page.getByText("Uploaded classroom-verification.pdf", { exact: true })).toBeVisible();
    await expect(page.getByLabel(/Page 1 of 1 for Temporary PDF upload verification/)).toBeVisible();

    const savedResponse = page.waitForResponse(
      (response) => response.url().endsWith("/api/classroom/admin/lessons") && response.request().method() === "PATCH",
    );
    await page.getByRole("button", { name: "Save lesson" }).click();
    expect((await savedResponse).status()).toBe(200);
    await expect(page.getByText("Saved", { exact: true })).toBeVisible();

    const persisted = await admin.request.get("/api/courses/classroom-acceptance-test");
    const course = await persisted.json();
    const lesson = course.modules
      .flatMap((module: { lessons: Array<{ id: string; pdfUrl: string | null }> }) => module.lessons)
      .find((candidate: { id: string }) => candidate.id === lessonId);
    expect(lesson.pdfUrl).toBe(`/api/classroom/media/${assetId}`);
    expect((await admin.request.get(`/api/classroom/media/${assetId}`)).status()).toBe(200);
  } finally {
    if (lessonId) {
      const deleted = await admin.request.delete(`/api/classroom/admin/lessons?id=${encodeURIComponent(lessonId)}`);
      expect(deleted.status()).toBe(200);
    }
    if (assetId) {
      expect((await admin.request.get(`/api/classroom/media/${assetId}`)).status()).toBe(404);
    }
    await admin.close();
  }
});

