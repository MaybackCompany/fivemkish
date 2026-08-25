import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { resolveToolBrand } from "@/lib/tool-brand-logos";
import {
  seedToolRegistry,
  TOOL_CATEGORIES,
  TOOL_REGISTRY,
  type RegistryTool,
} from "@/lib/tools-registry";

type SeedRow = Omit<RegistryTool, "featured"> & {
  id: string;
  kind: "TOOL";
  downloadUrl: null;
  featured: boolean;
  position: number;
  published: boolean;
};

function fakeDb(initialRows: SeedRow[] = []) {
  const rows = new Map(initialRows.map((row) => [row.id, row]));
  const tool = {
    async findFirst({ where }: { where: { name: string; audience: string } }) {
      const row = [...rows.values()].find(
        (candidate) =>
          candidate.name === where.name && candidate.audience === where.audience,
      );
      return row ? { id: row.id } : null;
    },
    async update({ where, data }: { where: { id: string }; data: Partial<SeedRow> }) {
      const row = rows.get(where.id)!;
      const updated = { ...row, ...data };
      rows.set(where.id, updated);
      return updated;
    },
    async create({ data }: { data: Omit<SeedRow, "id"> }) {
      const row = { ...data, id: `tool-${rows.size + 1}` };
      rows.set(row.id, row);
      return row;
    },
    async updateMany() {
      let count = 0;
      for (const [id, row] of rows) {
        if (row.published && row.url.startsWith("/admin")) {
          rows.set(id, { ...row, published: false });
          count += 1;
        }
      }
      return { count };
    },
  };

  return {
    db: { tool } as unknown as Parameters<typeof seedToolRegistry>[0],
    rows,
  };
}

describe("tools registry", () => {
  it("uses the required categories, public HTTPS URLs, and neutral copy", () => {
    expect([...new Set(TOOL_REGISTRY.map((tool) => tool.category))]).toEqual(
      TOOL_CATEGORIES,
    );
    expect(
      new Set(TOOL_REGISTRY.map((tool) => `${tool.audience}:${tool.name}`)).size,
    ).toBe(TOOL_REGISTRY.length);

    for (const tool of TOOL_REGISTRY) {
      expect(new URL(tool.url).protocol).toBe("https:");
      expect(tool.url).not.toContain("/admin");
      expect(tool.description).not.toMatch(
        /\b(best|largest|recommended partner|24\/7|vetted)\b/i,
      );
    }
  });

  it("uses local official marks for registry brands that already have them", () => {
    for (const name of [
      "FiveM artifacts",
      "ESX",
      "QBCore",
      "Qbox",
      "Tebex",
      "Visual Studio Code",
      "FiveM on GitHub",
    ]) {
      const tool = TOOL_REGISTRY.find((candidate) => candidate.name === name)!;
      expect(resolveToolBrand(tool)?.src).toMatch(/^\/logos\/brands\//);
    }
  });

  it("seeds idempotently and unpublishes member-visible admin links", async () => {
    const adminRow: SeedRow = {
      id: "legacy-admin-tool",
      name: "Hermes AI",
      description: "Admin tool",
      url: "/admin/blog",
      audience: "ai",
      category: "AI",
      iconKey: "PenTool",
      kind: "TOOL",
      downloadUrl: null,
      featured: false,
      position: 99,
      published: true,
    };
    const { db, rows } = fakeDb([adminRow]);

    const first = await seedToolRegistry(db);
    const second = await seedToolRegistry(db);

    expect(first).toEqual({
      created: TOOL_REGISTRY.length,
      updated: 0,
      hidden: 1,
    });
    expect(second).toEqual({
      created: 0,
      updated: TOOL_REGISTRY.length,
      hidden: 0,
    });
    expect(rows).toHaveLength(TOOL_REGISTRY.length + 1);
    expect(rows.get("legacy-admin-tool")?.published).toBe(false);
  });

  it("keeps the toolkit on one initial tool load with populated and empty states", () => {
    const root = process.cwd();
    const page = fs.readFileSync(
      path.join(root, "src/app/[locale]/toolkit/page.tsx"),
      "utf8",
    );
    const client = fs.readFileSync(
      path.join(root, "src/app/[locale]/toolkit/ToolsClient.tsx"),
      "utf8",
    );

    expect(page.match(/getToolsForAudience\(/g)).toHaveLength(1);
    expect(page).toContain("locked\n    ? [] satisfies PublicTool[]");
    expect(page).not.toContain("Promise.resolve([] satisfies PublicTool[])");
    expect(client).not.toMatch(/\bfetch\(|\buseEffect\b/);
    expect(client).toContain("TOOL_CATEGORIES");
    expect(client).toContain("groups.length === 0");
    expect(client).toContain("function EmptyRegistry()");
    expect(client).toContain("var(--r-card)");
    expect(client).toContain("var(--surface)");
  });
});
