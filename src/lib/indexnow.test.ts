import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  INDEXNOW_HOST,
  INDEXNOW_KEY,
  canonicalizeUrl,
  filterSitemapUrls,
  filterUrls,
  isSubmittablePath,
  keyLocation,
  sitemapEntriesFromXml,
  submitUrls,
} from "./indexnow";

const ORIGIN = `https://${INDEXNOW_HOST}`;

describe("canonicalizeUrl", () => {
  it("accepts a canonical https URL on the site host", () => {
    expect(canonicalizeUrl(`${ORIGIN}/blog/some-post`)).toBe(`${ORIGIN}/blog/some-post`);
  });

  it("maps the retired default-locale prefix to the bare canonical URL", () => {
    expect(canonicalizeUrl(`${ORIGIN}/en`)).toBe(`${ORIGIN}/`);
    expect(canonicalizeUrl(`${ORIGIN}/en/blog/some-post`)).toBe(
      `${ORIGIN}/blog/some-post`,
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
    expect(canonicalizeUrl(`${ORIGIN}/en/blog/x#section`)).toBe(`${ORIGIN}/blog/x`);
  });

  it("strips tracking query params but keeps meaningful ones", () => {
    expect(canonicalizeUrl(`${ORIGIN}/en/blog/x?utm_source=fb&gclid=123`)).toBe(`${ORIGIN}/blog/x`);
    expect(canonicalizeUrl(`${ORIGIN}/en/blog/x?page=2`)).toBe(`${ORIGIN}/blog/x?page=2`);
  });

  it("normalizes a trailing slash to match the canonical", () => {
    expect(canonicalizeUrl(`${ORIGIN}/en/blog/x/`)).toBe(`${ORIGIN}/blog/x`);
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
    expect(isSubmittablePath("/en/blog/some-post")).toBe(true);
    expect(isSubmittablePath("/en/pricing")).toBe(true);
  });
  it("blocks private + asset paths", () => {
    expect(isSubmittablePath("/en/admin/x")).toBe(false);
    expect(isSubmittablePath("/en/login")).toBe(false);
    expect(isSubmittablePath("/en/images/blog/x.webp")).toBe(false);
  });
});

describe("filterUrls", () => {
  it("de-duplicates retired and canonical twins and drops invalid URLs", () => {
    const out = filterUrls([
      `${ORIGIN}/en/blog/x`,
      `${ORIGIN}/blog/x`,
      `${ORIGIN}/en/blog/x#a`, // dup after canonicalization
      "https://evil.com/en/x", // dropped
      `${ORIGIN}/en/admin/y`, // dropped (private)
    ]);
    expect(out).toEqual([`${ORIGIN}/blog/x`]);
  });

  it("trusts sitemap-owned public course PDPs without opening manual private submissions", () => {
    const course = `${ORIGIN}/classroom/public-course`;
    expect(filterUrls([course])).toEqual([]);
    expect(filterSitemapUrls([course])).toEqual([course]);
  });
});

describe("sitemapEntriesFromXml", () => {
  it("keeps bare English and live localized URLs while canonicalizing retired /en rows", () => {
    const xml = `<?xml version="1.0"?><urlset>
      <url><loc>${ORIGIN}/</loc><lastmod>2026-08-10</lastmod></url>
      <url><loc>${ORIGIN}/pricing</loc></url>
      <url><loc>${ORIGIN}/es/pricing</loc></url>
      <url><loc>${ORIGIN}/classroom/public-course</loc></url>
      <url><loc>${ORIGIN}/en/pricing</loc></url>
      <url><loc>https://evil.example/pricing</loc></url>
    </urlset>`;

    expect(sitemapEntriesFromXml(xml)).toEqual([
      [`${ORIGIN}/`, "2026-08-10"],
      [`${ORIGIN}/pricing`, ""],
      [`${ORIGIN}/es/pricing`, ""],
      [`${ORIGIN}/classroom/public-course`, ""],
    ]);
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
    const r = await submitUrls([`${ORIGIN}/en/blog/x`], { force: false });
    expect(r.skipped).toBe("non-production");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("dry-run builds no network calls", async () => {
    const r = await submitUrls([`${ORIGIN}/en/blog/x`], { force: true, dryRun: true });
    expect(r.skipped).toBe("dry-run");
    expect(r.submitted).toBe(1);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("submits an indexable course PDP when the authoritative sitemap supplied it", async () => {
    const course = `${ORIGIN}/classroom/public-course`;
    const r = await submitUrls([course], {
      force: true,
      dryRun: true,
      source: "sitemap",
    });
    expect(r.submitted).toBe(1);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends the correct IndexNow payload to a single endpoint", async () => {
    fetchMock.mockResolvedValue({ status: 200, headers: new Headers() });
    await submitUrls([`${ORIGIN}/en/blog/x`], {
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
      urlList: [`${ORIGIN}/blog/x`],
    });
  });

  it("treats 200 as success", async () => {
    fetchMock.mockResolvedValue({ status: 200, headers: new Headers() });
    const r = await submitUrls([`${ORIGIN}/en/blog/x`], {
      force: true,
      endpoints: ["https://api.indexnow.org/indexnow"],
    });
    expect(r.results[0].ok).toBe(true);
    expect(r.results[0].attempts).toBe(1);
  });

  it("does not retry a permanent 403 (bad/inaccessible key)", async () => {
    fetchMock.mockResolvedValue({ status: 403, headers: new Headers() });
    const r = await submitUrls([`${ORIGIN}/en/blog/x`], {
      force: true,
      endpoints: ["https://api.indexnow.org/indexnow"],
    });
    expect(r.results[0].ok).toBe(false);
    expect(r.results[0].status).toBe(403);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does not retry a permanent 422 (host/schema mismatch)", async () => {
    fetchMock.mockResolvedValue({ status: 422, headers: new Headers() });
    const r = await submitUrls([`${ORIGIN}/en/blog/x`], {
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
    const r = await submitUrls([`${ORIGIN}/en/blog/x`], {
      force: true,
      endpoints: ["https://api.indexnow.org/indexnow"],
    });
    expect(r.results[0].ok).toBe(true);
    expect(r.results[0].attempts).toBe(2);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("survives a network failure without throwing", async () => {
    fetchMock.mockRejectedValue(new Error("network down"));
    const r = await submitUrls([`${ORIGIN}/en/blog/x`], {
      force: true,
      endpoints: ["https://api.indexnow.org/indexnow"],
    });
    expect(r.results[0].ok).toBe(false);
    expect(r.results[0].error).toContain("network down");
    expect(fetchMock).toHaveBeenCalledTimes(3); // retried to the limit
  });
});

