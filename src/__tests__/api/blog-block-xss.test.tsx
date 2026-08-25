import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  findUnique: vi.fn(),
  findFirst: vi.fn(),
  update: vi.fn(),
}));

vi.mock("@/lib/permissions", () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock("@/lib/db", () => ({
  db: {
    blogArticle: {
      findUnique: mocks.findUnique,
      findFirst: mocks.findFirst,
      update: mocks.update,
    },
  },
}));
vi.mock("@/lib/blog-qa", () => ({
  runQaChecks: vi.fn(() => []),
  canPublish: vi.fn(() => true),
  canonicalUrlOk: vi.fn(() => true),
}));

import { PUT } from "@/app/api/admin/blog/[id]/route";
import ParagraphBlock from "@/components/blog-blocks/ParagraphBlock";

const existing = {
  id: "article_1",
  slug: "safe-article",
  title: "Safe article",
  status: "draft",
  publishedAt: null,
  scheduledAt: null,
};

const maliciousHtml = [
  '<p onclick="steal()">Read ',
  '<a href="javascript:steal()" onmouseover="steal()">this</a>',
  '<img src="x" onerror="steal()">',
  '<script>steal()</script><strong>safe text</strong></p>',
].join("");

function request(body: unknown): NextRequest {
  return new NextRequest("http://localhost/api/admin/blog/article_1", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

async function updateArticle(body: unknown) {
  return PUT(request(body), {
    params: Promise.resolve({ id: "article_1" }),
  });
}

function persistedBlocks(): Array<Record<string, unknown>> {
  const raw = mocks.update.mock.calls[0][0].data.blocksJson as string;
  return JSON.parse(raw) as Array<Record<string, unknown>>;
}

function expectSafeParagraph(html: string) {
  expect(html).toContain("<strong>safe text</strong>");
  expect(html).not.toMatch(/<script|onclick|onerror|onmouseover|javascript:/i);
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireAdmin.mockResolvedValue({ user: { id: "admin_1" } });
  mocks.findUnique.mockResolvedValue(existing);
  mocks.findFirst.mockResolvedValue(null);
  mocks.update.mockImplementation(
    async ({ data }: { data: Record<string, unknown> }) => ({
      ...existing,
      ...data,
    }),
  );
});

describe("blog paragraph stored-XSS defenses", () => {
  it("sanitizes paragraph HTML in the merge-safe block editor save", async () => {
    const blocks = [
      { id: "p_1", type: "p", html: maliciousHtml },
      { id: "h_1", type: "h2", text: "A normal heading" },
    ];

    const response = await updateArticle({ blocksJson: JSON.stringify(blocks) });

    expect(response.status).toBe(200);
    const persisted = persistedBlocks();
    expectSafeParagraph(String(persisted[0]?.html));
    expect(persisted[1]).toEqual(blocks[1]);
  });

  it("sanitizes paragraph HTML when blocks accompany a full article update", async () => {
    const response = await updateArticle({
      slug: "safe-article",
      title: "Safe article",
      status: "draft",
      blocksJson: JSON.stringify([
        { id: "p_1", type: "p", html: maliciousHtml },
      ]),
    });

    expect(response.status).toBe(200);
    expectSafeParagraph(String(persistedBlocks()[0]?.html));
  });

  it.each([
    ["invalid JSON", "{"],
    ["non-array JSON", JSON.stringify({ type: "p", html: "safe" })],
    [
      "a non-string paragraph payload",
      JSON.stringify([{ id: "p_1", type: "p", html: { raw: maliciousHtml } }]),
    ],
  ])("rejects %s instead of persisting it", async (_label, blocksJson) => {
    const response = await updateArticle({ blocksJson });

    expect(response.status).toBe(400);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("sanitizes legacy malicious HTML again at render time", () => {
    const markup = renderToStaticMarkup(
      <ParagraphBlock
        block={{ id: "p_1", type: "p", html: maliciousHtml }}
      />,
    );

    expectSafeParagraph(markup);
  });
});
