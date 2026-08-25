import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  findUnique: vi.fn(),
  findFirst: vi.fn(),
  findMany: vi.fn(),
  update: vi.fn(),
}));

vi.mock("@/lib/permissions", () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock("@/lib/db", () => ({
  db: {
    blogArticle: {
      findUnique: mocks.findUnique,
      findFirst: mocks.findFirst,
      findMany: mocks.findMany,
      update: mocks.update,
    },
  },
}));
vi.mock("@/lib/blog-qa", () => ({
  runQaChecks: vi.fn(() => []),
  canPublish: vi.fn(() => true),
  canonicalUrlOk: vi.fn(() => true),
}));

import { GET as getArticle, PUT } from "@/app/api/admin/blog/[id]/route";
import { GET as listArticles } from "@/app/api/admin/blog/route";

const existing = {
  id: "statistics-article",
  slug: "fivem-server-statistics",
  title: "FiveM server statistics",
  status: "draft",
  publishedAt: null,
  scheduledAt: null,
};

function request(status: "published" | "scheduled") {
  return new NextRequest("http://localhost/api/admin/blog/statistics-article", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      slug: "fivem-server-statistics",
      title: "FiveM server statistics",
      status,
      scheduledAt:
        status === "scheduled" ? "2099-01-01T00:00:00.000Z" : undefined,
    }),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireAdmin.mockResolvedValue({ user: { id: "admin" } });
  mocks.findUnique.mockResolvedValue(existing);
  mocks.findFirst.mockResolvedValue(null);
  mocks.findMany.mockResolvedValue([
    {
      ...existing,
      cluster: "hosting-cost",
      authorName: "Kishi",
      targetQueryTheme: "FiveM server statistics",
      readingTime: 8,
      viewCount: 0,
      updatedAt: new Date("2026-08-10T00:00:00.000Z"),
    },
  ]);
});

describe("statistics publication write boundary", () => {
  it("reports the shared contract block in detail and list responses", async () => {
    const detail = await getArticle(request("published"), {
      params: Promise.resolve({ id: existing.id }),
    });
    const detailBody = await detail.json();
    expect(detailBody.canPublish).toBe(false);
    expect(detailBody.publicationBlockReasons).toContainEqual(
      expect.stringMatching(/statistics/i),
    );

    const list = await listArticles();
    const listBody = await list.json();
    expect(listBody[0].qaPass).toBe(false);
    expect(listBody[0].publicationBlockReasons).toContainEqual(
      expect.stringMatching(/statistics/i),
    );
  });

  it.each(["published", "scheduled"] as const)(
    "rejects %s while the evidence contract is invalid",
    async (status) => {
      const response = await PUT(request(status), {
        params: Promise.resolve({ id: existing.id }),
      });
      const body = await response.json();

      expect(response.status).toBe(422);
      expect(body.error).toMatch(/statistics publication blocked/i);
      expect(body.failedChecks).toContainEqual(
        expect.objectContaining({ id: "publication_state" }),
      );
      expect(mocks.update).not.toHaveBeenCalled();
    },
  );
});
