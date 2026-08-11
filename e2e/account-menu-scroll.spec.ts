import { test, expect, type Page } from "@playwright/test";

// Repro + guard for the recurring "account menu won't scroll" bug.
// Preconditions (handled outside this spec):
//   - throwaway admin seeded: scripts/_probe-menu-user.ts up
//   - server launched with ADMIN_BREAK_GLASS_EMAIL=test-admin@probe.local
// The viewport (1280x720, set in playwright.config) is shorter than the admin
// menu, so the popup MUST scroll internally to reach "Log out".

const EMAIL = "test-admin@probe.local";
const PASSWORD = "Probe!menu-7scroll";
const LOCALE = "en";

const TRIGGER = '[aria-label="Open account menu"]';
const POPUP = '[data-slot="dropdown-menu-content"]';

async function login(page: Page): Promise<void> {
  await page.goto(`/${LOCALE}/sign-in`);
  const res = await page.evaluate(
    async ({ email, password, locale }) => {
      const r = await fetch("/api/auth/password-login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password, locale }),
      });
      return { status: r.status, body: await r.text() };
    },
    { email: EMAIL, password: PASSWORD, locale: LOCALE },
  );
  expect(res.status, `password-login failed: ${res.body}`).toBe(200);
}

async function openMenu(page: Page) {
  // Land on a page whose Navbar renders the account avatar.
  await page.goto(`/${LOCALE}/dashboard`);
  const trigger = page.locator(TRIGGER).first();
  await expect(trigger, "account avatar trigger not found").toBeVisible({
    timeout: 15_000,
  });
  await trigger.click();
  const popup = page.locator(POPUP).first();
  await expect(popup).toBeVisible();
  // Let base-ui's open animation + auto-resize settle.
  await page.waitForTimeout(400);
  return popup;
}

test("account menu scrolls to reach the last item", async ({ page }, info) => {
  await login(page);
  const popup = await openMenu(page);

  // ── Diagnostics: always captured, so even a RED run yields the root cause ──
  const diag = await popup.evaluate((el) => {
    const cs = getComputedStyle(el);
    const rect = el.getBoundingClientRect();
    const positioner = el.parentElement;
    const posCs = positioner ? getComputedStyle(positioner) : null;
    return {
      innerHeight: window.innerHeight,
      popup: {
        clientHeight: el.clientHeight,
        scrollHeight: el.scrollHeight,
        rectTop: Math.round(rect.top),
        rectBottom: Math.round(rect.bottom),
        maxHeight: cs.maxHeight,
        height: cs.height,
        overflowY: cs.overflowY,
        availableHeightVar: cs.getPropertyValue("--available-height").trim(),
      },
      positioner: posCs
        ? {
            availableHeightVar: posCs
              .getPropertyValue("--available-height")
              .trim(),
            maxHeight: posCs.maxHeight,
            overflow: posCs.overflow,
          }
        : null,
    };
  });
  console.log("MENU_DIAG " + JSON.stringify(diag, null, 2));
  await info.attach("menu-diagnostics", {
    body: JSON.stringify(diag, null, 2),
    contentType: "application/json",
  });

  // ── Assertion 1: popup fits within the viewport (not clipped off-screen) ──
  expect(
    diag.popup.rectBottom,
    "popup bottom extends past the viewport (no viewport cap)",
  ).toBeLessThanOrEqual(diag.innerHeight + 1);

  // ── Assertion 2: content overflows the cap => an internal scrollbar exists ─
  expect(
    diag.popup.scrollHeight,
    "menu does not overflow — test viewport may be too tall to prove scroll",
  ).toBeGreaterThan(diag.popup.clientHeight);

  // ── Assertion 3: wheeling over the popup actually moves it ──
  const box = await popup.boundingBox();
  expect(box).not.toBeNull();
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
  await page.mouse.wheel(0, 600);
  await page.waitForTimeout(150);
  const scrollTop = await popup.evaluate((el) => el.scrollTop);
  expect(scrollTop, "wheel did not scroll the popup").toBeGreaterThan(0);

  // ── Assertion 4: the LAST item (Log out) can be reached + clicked ──
  const logout = page.getByRole("menuitem", { name: /log ?out/i }).first();
  await logout.scrollIntoViewIfNeeded();
  const reachable = await logout.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return r.top >= 0 && r.bottom <= window.innerHeight && r.height > 0;
  });
  expect(reachable, "Log out row is not reachable within the viewport").toBe(
    true,
  );
});

