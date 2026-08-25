import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  INDEXNOW_HOST,
  INDEXNOW_KEY,
  canonicalizeUrl,
  filterSitemapUrls,
  filterPreviousManifestUrls,
  filterUrls,
  isSubmittablePath,
  keyLocation,
  shouldPersistIndexNowManifest,
  sitemapEntriesFromXml,
  submitUrls,
} from "./indexnow";

const ORIGIN = `https://${INDEXNOW_HOST}`;
const APPROVED_ARTICLE = "best-fivem-anticheat-2026";

describe("canonicalizeUrl", () => {
  it("accepts a canonical https URL on the site host", () => {
    expect(canonicalizeUrl(`${ORIGIN}/blog/${APPROVED_ARTICLE}`)).toBe(
      `${ORIGIN}/blog/${APPROVED_ARTICLE}`,
    );
  });

  it("maps the retired default-locale prefix to the bare canonical URL", () => {
    expect(canonicalizeUrl(`${ORIGIN}/en`)).toBe(`${ORIGIN}/`);
    expect(canonicalizeUrl(`${ORIGIN}/en/blog/${APPROVED_ARTICLE}`)).toBe(
      `${ORIGIN}/blog/${APPROVED_ARTICLE}`,
    );
  });

  it("rejects http (non-https) URLs", () => {
    expect(canonicalizeUrl(`http://${INDEXNOW_HOST}/en/blog/x`)).toBeNull();
  });

  it("rejects the www host to avoid host mixing", () => {
    expect(canonicalizeUrl(`https://www.${INDEXNOW_HOST}/en/blog/x`)).toBeNull();
  });

  it("rejects foreign domains", () => {
    expect(canonicalizeUrl("https://evil.example.com/en/blog/x")).toBeNull();
  });

  it("rejects unparseable input", () => {
    expect(canonicalizeUrl("not a url")).toBeNull();
  });

  it("strips the fragment", () => {
    expect(canonicalizeUrl(`${ORIGIN}/en/blog/${APPROVED_ARTICLE}#section`)).toBe(
      `${ORIGIN}/blog/${APPROVED_ARTICLE}`,
    );
  });

  it("strips tracking query params but keeps meaningful ones", () => {
    expect(
      canonicalizeUrl(
        `${ORIGIN}/en/blog/${APPROVED_ARTICLE}?utm_source=fb&gclid=123`,
      ),
    ).toBe(`${ORIGIN}/blog/${APPROVED_ARTICLE}`);
    expect(
      canonicalizeUrl(`${ORIGIN}/en/blog/${APPROVED_ARTICLE}?page=2`),
    ).toBe(`${ORIGIN}/blog/${APPROVED_ARTICLE}?page=2`);
  });

  it("normalizes a trailing slash to match the canonical", () => {
    expect(canonicalizeUrl(`${ORIGIN}/en/blog/${APPROVED_ARTICLE}/`)).toBe(
      `${ORIGIN}/blog/${APPROVED_ARTICLE}`,
    );
  });

  it("rejects private/admin/api routes", () => {
    expect(canonicalizeUrl(`${ORIGIN}/en/admin/blog`)).toBeNull();
    expect(canonicalizeUrl(`${ORIGIN}/en/dashboard/home`)).toBeNull();
    expect(canonicalizeUrl(`${ORIGIN}/api/blog`)).toBeNull();
    expect(canonicalizeUrl(`${ORIGIN}/en/checkout/cart`)).toBeNull();
  });
});

describe("isSubmittablePath", () => {
  it("allows public content paths", () => {
    expect(isSubmittablePath(`/en/blog/${APPROVED_ARTICLE}`)).toBe(true);
    expect(isSubmittablePath("/en/plans/membership")).toBe(true);
    expect(isSubmittablePath("/school/lessons/install-fivem-client")).toBe(true);
    expect(isSubmittablePath("/services")).toBe(true);
    expect(isSubmittablePath("/terms")).toBe(false);
    expect(isSubmittablePath("/pricing")).toBe(false);
  });
  it("blocks arbitrary and withheld article paths from manual submission", () => {
    expect(isSubmittablePath("/blog/some-post")).toBe(false);
    expect(
      isSubmittablePath(
        "/blog/fivem-server-hardware-requirements-by-player-count",
      ),
    ).toBe(false);
    expect(isSubmittablePath("/blog/fivem-server-statistics")).toBe(false);
    expect(canonicalizeUrl(`${ORIGIN}/blog/some-post`)).toBeNull();
  });
  it("blocks private + asset paths", () => {
    expect(isSubmittablePath("/en/admin/x")).toBe(false);
    expect(isSubmittablePath("/en/login")).toBe(false);
    expect(isSubmittablePath("/school/lessons/anti-cheat")).toBe(false);
    expect(isSubmittablePath("/en/images/blog/x.webp")).toBe(false);
  });
});

describe("filterUrls", () => {
  it("de-duplicates retired and canonical twins and drops invalid URLs", () => {
    const out = filterUrls([
      `${ORIGIN}/en/blog/${APPROVED_ARTICLE}`,
      `${ORIGIN}/blog/${APPROVED_ARTICLE}`,
      `${ORIGIN}/en/blog/${APPROVED_ARTICLE}#a`, // dup after canonicalization
      "https://evil.com/en/x", // dropped
      `${ORIGIN}/en/admin/y`, // dropped (private)
    ]);
    expect(out).toEqual([`${ORIGIN}/blog/${APPROVED_ARTICLE}`]);
  });

  it("trusts a sitemap-owned dynamic archive without opening manual submissions", () => {
    const category = `${ORIGIN}/blog/category/server-owners`;
    expect(filterUrls([category])).toEqual([]);
    expect(filterSitemapUrls([category])).toEqual([category]);
    expect(filterSitemapUrls([`${ORIGIN}/not-an-authoritative-route`])).toEqual(
      [],
    );
    expect(
      filterSitemapUrls([`${ORIGIN}/blog/fivem-server-statistics`]),
    ).toEqual([]);
  });
});

describe("sitemapEntriesFromXml", () => {
  it("keeps canonical acquisition URLs and collapses untranslated locale shadows", () => {
    const xml = `<?xml version="1.0"?><urlset>
      <url><loc>${ORIGIN}/</loc><lastmod>2026-08-10</lastmod></url>
      <url><loc>${ORIGIN}/plans/membership</loc></url>
      <url><loc>${ORIGIN}/es/plans/membership</loc></url>
      <url><loc>${ORIGIN}/blog/category/server-owners</loc></url>
      <url><loc>${ORIGIN}/en/plans/membership</loc></url>
      <url><loc>https://evil.example/plans/membership</loc></url>
    </urlset>`;

    expect(sitemapEntriesFromXml(xml)).toEqual([
      [`${ORIGIN}/`, "2026-08-10"],
      [`${ORIGIN}/plans/membership`, ""],
      [`${ORIGIN}/blog/category/server-owners`, ""],
    ]);
  });

  it("never trusts private routes or assets even when they appear in sitemap XML", () => {
    const xml = `<?xml version="1.0"?><urlset>
      <url><loc>${ORIGIN}/checkout/success</loc></url>
      <url><loc>${ORIGIN}/affiliates/dashboard</loc></url>
      <url><loc>${ORIGIN}/images/share-card.webp</loc></url>
      <url><loc>${ORIGIN}/blog/category/server-owners</loc></url>
    </urlset>`;

    expect(sitemapEntriesFromXml(xml)).toEqual([
      [`${ORIGIN}/blog/category/server-owners`, ""],
    ]);
  });

  it.each([
    ["a non-urlset document", "<html><body>ok</body></html>"],
    ["an empty urlset", '<?xml version="1.0"?><urlset></urlset>'],
    [
      "a truncated urlset",
      `<?xml version="1.0"?><urlset><url><loc>${ORIGIN}/plans</loc></url>`,
    ],
    [
      "a malformed URL record",
      `<?xml version="1.0"?><urlset><url><loc>${ORIGIN}/plans</url></urlset>`,
    ],
  ])("rejects %s", (_label, xml) => {
    expect(() => sitemapEntriesFromXml(xml)).toThrow("Invalid sitemap XML");
  });

  it("rejects a well-formed sitemap with zero valid submission entries", () => {
    const xml = `<?xml version="1.0"?><urlset>
      <url><loc>https://foreign.example/plans</loc></url>
      <url><loc>${ORIGIN}/checkout/success</loc></url>
    </urlset>`;

    expect(() => sitemapEntriesFromXml(xml)).toThrow(
      "no canonical public URL entries",
    );
  });
});

describe("previous sitemap manifest provenance", () => {
  it("keeps public redirect and gone URLs eligible for a removal recrawl", () => {
    expect(
      filterPreviousManifestUrls([
        `${ORIGIN}/pricing`,
        `${ORIGIN}/resources`,
      ]),
    ).toEqual([`${ORIGIN}/pricing`, `${ORIGIN}/resources`]);
  });

  it("rejects private, asset, foreign, and non-https previous entries", () => {
    expect(
      filterPreviousManifestUrls([
        `${ORIGIN}/admin`,
        `${ORIGIN}/images/card.webp`,
        "https://foreign.example/pricing",
        `http://${INDEXNOW_HOST}/pricing`,
      ]),
    ).toEqual([]);
  });
});

describe("submitUrls", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("skips an empty URL list", async () => {
    const r = await submitUrls([], { force: true });
    expect(r.skipped).toBe("empty");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("skips outside production unless forced (NODE_ENV=test here)", async () => {
    const r = await submitUrls([`${ORIGIN}/en/blog/${APPROVED_ARTICLE}`], { force: false });
    expect(r.skipped).toBe("non-production");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("dry-run builds no network calls", async () => {
    const r = await submitUrls([`${ORIGIN}/en/blog/${APPROVED_ARTICLE}`], { force: true, dryRun: true });
    expect(r.skipped).toBe("dry-run");
    expect(r.submitted).toBe(1);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("submits a qualifying archive when the authoritative sitemap supplied it", async () => {
    const category = `${ORIGIN}/blog/category/server-owners`;
    const r = await submitUrls([category], {
      force: true,
      dryRun: true,
      source: "sitemap",
    });
    expect(r.submitted).toBe(1);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends the correct IndexNow payload to a single endpoint", async () => {
    fetchMock.mockResolvedValue({ status: 200, headers: new Headers() });
    await submitUrls([`${ORIGIN}/en/blog/${APPROVED_ARTICLE}`], {
      force: true,
      endpoints: ["https://api.indexnow.org/indexnow"],
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.indexnow.org/indexnow");
    expect(init.method).toBe("POST");
    const body = JSON.parse(init.body);
    expect(body).toEqual({
      host: INDEXNOW_HOST,
      key: INDEXNOW_KEY,
      keyLocation: keyLocation(),
      urlList: [`${ORIGIN}/blog/${APPROVED_ARTICLE}`],
    });
  });

  it("treats 200 as success", async () => {
    fetchMock.mockResolvedValue({ status: 200, headers: new Headers() });
    const r = await submitUrls([`${ORIGIN}/en/blog/${APPROVED_ARTICLE}`], {
      force: true,
      endpoints: ["https://api.indexnow.org/indexnow"],
    });
    expect(r.results[0].ok).toBe(true);
    expect(r.results[0].attempts).toBe(1);
  });

  it("does not retry a permanent 403 (bad/inaccessible key)", async () => {
    fetchMock.mockResolvedValue({ status: 403, headers: new Headers() });
    const r = await submitUrls([`${ORIGIN}/en/blog/${APPROVED_ARTICLE}`], {
      force: true,
      endpoints: ["https://api.indexnow.org/indexnow"],
    });
    expect(r.results[0].ok).toBe(false);
    expect(r.results[0].status).toBe(403);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does not retry a permanent 422 (host/schema mismatch)", async () => {
    fetchMock.mockResolvedValue({ status: 422, headers: new Headers() });
    const r = await submitUrls([`${ORIGIN}/en/blog/${APPROVED_ARTICLE}`], {
      force: true,
      endpoints: ["https://api.indexnow.org/indexnow"],
    });
    expect(r.results[0].ok).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("retries a temporary 429 then succeeds", async () => {
    fetchMock
      .mockResolvedValueOnce({ status: 429, headers: new Headers() })
      .mockResolvedValueOnce({ status: 200, headers: new Headers() });
    const r = await submitUrls([`${ORIGIN}/en/blog/${APPROVED_ARTICLE}`], {
      force: true,
      endpoints: ["https://api.indexnow.org/indexnow"],
    });
    expect(r.results[0].ok).toBe(true);
    expect(r.results[0].attempts).toBe(2);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("survives a network failure without throwing", async () => {
    fetchMock.mockRejectedValue(new Error("network down"));
    const r = await submitUrls([`${ORIGIN}/en/blog/${APPROVED_ARTICLE}`], {
      force: true,
      endpoints: ["https://api.indexnow.org/indexnow"],
    });
    expect(r.results[0].ok).toBe(false);
    expect(r.results[0].error).toContain("network down");
    expect(fetchMock).toHaveBeenCalledTimes(3); // retried to the limit
  });
});

describe("IndexNow manifest safety", () => {
  it("advances a sitemap snapshot only after a real successful submission", () => {
    expect(
      shouldPersistIndexNowManifest(
        {
          submitted: 1,
          batches: 1,
          results: [{ endpoint: "indexnow", status: 200, ok: true, attempts: 1 }],
        },
        false,
      ),
    ).toBe(true);
    expect(
      shouldPersistIndexNowManifest(
        {
          submitted: 1,
          batches: 1,
          results: [{ endpoint: "indexnow", status: 500, ok: false, attempts: 3 }],
        },
        false,
      ),
    ).toBe(false);
    expect(
      shouldPersistIndexNowManifest(
        { submitted: 1, skipped: "dry-run", batches: 1, results: [] },
        true,
      ),
    ).toBe(false);
    expect(shouldPersistIndexNowManifest(null, true)).toBe(false);
    expect(shouldPersistIndexNowManifest(null, false)).toBe(true);
  });
});
