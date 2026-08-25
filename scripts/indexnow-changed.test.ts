import { describe, expect, it, vi } from "vitest";
import type { SubmitResult } from "../src/lib/indexnow";
import { INDEXNOW_HOST } from "../src/lib/indexnow";
import { runChangedSitemap } from "./lib/indexnow-changed";

const ORIGIN = `https://${INDEXNOW_HOST}`;

function sitemap(...urls: string[]): string {
  return `<?xml version="1.0"?><urlset>${urls
    .map((url) => `<url><loc>${url}</loc><lastmod>2026-08-19</lastmod></url>`)
    .join("")}</urlset>`;
}

function successfulSubmission(count: number): SubmitResult {
  return {
    submitted: count,
    batches: 1,
    results: [
      {
        endpoint: "indexnow",
        status: 200,
        ok: true,
        attempts: 1,
      },
    ],
  };
}

describe("changed sitemap orchestration", () => {
  it.each([
    "<html>not a sitemap</html>",
    '<?xml version="1.0"?><urlset></urlset>',
    `<?xml version="1.0"?><urlset><url><loc>${ORIGIN}/plans</loc></url>`,
  ])("leaves the previous manifest untouched for an invalid HTTP-200 body", async (xml) => {
    const persist = vi.fn();
    const submit = vi.fn();

    await expect(
      runChangedSitemap({
        xml,
        previous: { [`${ORIGIN}/plans`]: "2026-08-18" },
        dryRun: false,
        persist,
        submit,
      }),
    ).rejects.toThrow("Invalid sitemap XML");
    expect(persist).not.toHaveBeenCalled();
    expect(submit).not.toHaveBeenCalled();
  });

  it("submits changed current and removed retired URLs with distinct provenance", async () => {
    const persist = vi.fn();
    const submit = vi.fn(async (urls: readonly string[]) =>
      successfulSubmission(urls.length),
    );
    const current = `${ORIGIN}/plans/membership`;
    const removed = `${ORIGIN}/pricing`;

    const result = await runChangedSitemap({
      xml: sitemap(current),
      previous: { [current]: "2026-08-18", [removed]: "2026-08-18" },
      dryRun: false,
      persist,
      submit,
    });

    expect(result.exitCode).toBe(0);
    expect(submit).toHaveBeenNthCalledWith(
      1,
      [current],
      expect.objectContaining({ source: "sitemap" }),
    );
    expect(submit).toHaveBeenNthCalledWith(
      2,
      [removed],
      expect.objectContaining({ source: "previous-manifest" }),
    );
    expect(persist).toHaveBeenCalledWith({ [current]: "2026-08-19" });
  });

  it("does not replace the manifest when a real submission fails", async () => {
    const persist = vi.fn();
    const current = `${ORIGIN}/plans/membership`;
    const submit = vi.fn(async (): Promise<SubmitResult> => ({
      submitted: 1,
      batches: 1,
      results: [
        { endpoint: "indexnow", status: 503, ok: false, attempts: 3 },
      ],
    }));

    const result = await runChangedSitemap({
      xml: sitemap(current),
      previous: { [current]: "2026-08-18" },
      dryRun: false,
      persist,
      submit,
    });

    expect(result.exitCode).toBe(1);
    expect(persist).not.toHaveBeenCalled();
  });

  it("does not commit when a nonempty raw delta is entirely rejected", async () => {
    const persist = vi.fn();
    const submit = vi.fn();
    const current = `${ORIGIN}/plans/membership`;

    const result = await runChangedSitemap({
      xml: sitemap(current),
      previous: { [current]: "2026-08-19", [`${ORIGIN}/admin`]: "2026-08-18" },
      dryRun: false,
      persist,
      submit,
    });

    expect(result.exitCode).toBe(1);
    expect(persist).not.toHaveBeenCalled();
    expect(submit).not.toHaveBeenCalled();
  });

  it("does not claim to write or persist a first baseline during dry-run", async () => {
    const persist = vi.fn();
    const info = vi.fn();

    const result = await runChangedSitemap({
      xml: sitemap(`${ORIGIN}/plans`),
      previous: null,
      dryRun: true,
      persist,
      submit: vi.fn(),
      info,
    });

    expect(result.exitCode).toBe(0);
    expect(persist).not.toHaveBeenCalled();
    expect(info).toHaveBeenCalledWith(expect.stringContaining("would establish baseline"));
    expect(info).not.toHaveBeenCalledWith(expect.stringContaining("wrote baseline"));
  });
});
