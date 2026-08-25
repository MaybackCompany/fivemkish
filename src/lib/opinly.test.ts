import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchOpinlyCategories, fetchOpinlyRoutes } from "@/lib/opinly";

describe("Opinly discovery source health", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubEnv("OPINLY_API_KEY", "test-opinly-key");
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    fetchMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it.each([404, 503])(
    "throws for sitemap callers when an enabled endpoint returns HTTP %s",
    async (status) => {
      fetchMock.mockResolvedValue({ ok: false, status });

      await expect(fetchOpinlyRoutes({ failOnError: true })).rejects.toThrow(
        `Opinly discovery source failed: HTTP ${status}`,
      );
      await expect(fetchOpinlyCategories({ failOnError: true })).rejects.toThrow(
        `Opinly discovery source failed: HTTP ${status}`,
      );
    },
  );

  it("throws for strict sitemap callers on network and schema failures", async () => {
    fetchMock.mockRejectedValueOnce(new Error("network unavailable"));
    await expect(fetchOpinlyRoutes({ failOnError: true })).rejects.toThrow(
      "network unavailable",
    );

    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ not: "routes" }),
    });
    await expect(fetchOpinlyRoutes({ failOnError: true })).rejects.toThrow(
      "invalid response",
    );
  });

  it("keeps ordinary page readers resilient by default", async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 404 });

    await expect(fetchOpinlyRoutes()).resolves.toEqual([]);
  });
});
