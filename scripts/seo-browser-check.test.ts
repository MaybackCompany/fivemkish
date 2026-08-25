import { chromium, type Browser, type Page } from "@playwright/test";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { collectAccessibilitySnapshot } from "./seo-browser-check.mjs";

describe("SEO browser accessibility probe", () => {
  let browser: Browser;
  let page: Page;

  beforeAll(async () => {
    browser = await chromium.launch({ headless: true });
  });

  beforeEach(async () => {
    page = await browser.newPage();
  });

  afterEach(async () => {
    await page.close();
  });

  afterAll(async () => {
    await browser.close();
  });

  it("is import-safe and exposes the browser-side accessibility probe", async () => {
    await expect(import("./seo-browser-check.mjs")).resolves.toHaveProperty(
      "collectAccessibilitySnapshot",
      expect.any(Function),
    );
  });

  it("excludes fully clipped text without hiding normal contrast samples", async () => {
    await page.setContent(`
      <style>
        body { background: rgb(255, 255, 255); color: rgb(0, 0, 0); }
        .clip-path-hidden, .clip-hidden {
          position: absolute;
          width: 1px;
          height: 1px;
          color: rgb(180, 180, 180);
        }
        .clip-path-hidden { clip-path: inset(50%); }
        .clip-hidden { clip: rect(0 0 0 0); }
      </style>
      <a class="clip-path-hidden" href="#main-content">Path-hidden skip link</a>
      <a class="clip-hidden" href="#main-content">Rect-hidden skip link</a>
      <main id="main-content">
        <h1>Visible heading</h1>
        <p>Visible body copy</p>
        <a href="#main-content">Visible content link</a>
      </main>
    `);

    const result = await page.evaluate(collectAccessibilitySnapshot, {});

    expect(result.contrastSamples).toBe(3);
    expect(result.contrastFailures).toEqual([]);
  });

  it("checks the focused skip link after transition and verifies its destination", async () => {
    await page.setContent(`
      <style>
        body { margin: 0; background: rgb(255, 255, 255); }
        #skip-link {
          position: absolute;
          width: 1px;
          height: 1px;
          clip: rect(0 0 0 0);
          clip-path: inset(50%);
          overflow: hidden;
          color: rgb(180, 180, 180);
          background: rgb(255, 255, 255);
          transition: color 80ms linear;
        }
        #skip-link:focus {
          position: fixed;
          inset: 8px auto auto 8px;
          width: auto;
          height: auto;
          clip: auto;
          clip-path: none;
          overflow: visible;
          padding: 8px;
          color: rgb(0, 0, 0);
        }
        main { margin-top: 1200px; min-height: 200px; }
      </style>
      <a id="skip-link" href="#main-content">Skip to main content</a>
      <main id="main-content" tabindex="-1"><h1>Destination</h1></main>
    `);
    const module = await import("./seo-browser-check.mjs");
    const verifySkipLink = (module as unknown as {
      verifySkipLink: (
        targetPage: Page,
        route: string,
        check: (condition: boolean, message: string) => void,
      ) => Promise<void>;
    }).verifySkipLink;
    expect(verifySkipLink).toEqual(expect.any(Function));
    const failures: string[] = [];

    await verifySkipLink(page, "/fixture", (condition, message) => {
      if (!condition) failures.push(message);
    });

    expect(failures).toEqual([]);
    expect(await page.evaluate(() => location.hash)).toBe("#main-content");
    expect(await page.evaluate(() => document.activeElement?.id)).toBe("main-content");
  });
});
