import { defineConfig, devices } from "@playwright/test";

// Minimal Playwright setup. The server is launched OUTSIDE Playwright (so each
// phase — dev RED, dev GREEN, prod build — can control env like
// ADMIN_BREAK_GLASS_EMAIL). The spec only connects to PROBE_BASE_URL.
const baseURL = process.env.PROBE_BASE_URL ?? "http://localhost:3000";

export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  reporter: [["list"]],
  use: {
    baseURL,
    // A laptop viewport SHORTER than the admin menu, so the menu must scroll
    // internally. This is the exact condition the bug shows up under.
    viewport: { width: 1280, height: 720 },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});

