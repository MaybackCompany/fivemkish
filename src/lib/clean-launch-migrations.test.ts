import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const baseline = readFileSync(
  "prisma/migrations-postgresql/20260819000000_postgresql_baseline/migration.sql",
  "utf8",
);

describe("PostgreSQL baseline migration contract", () => {
  it("contains the current audience, acquisition, and application fields", () => {
    expect(baseline).toContain('"selectedAudiencePath" TEXT');
    expect(baseline).toContain('"acquisitionJson" TEXT');
    expect(baseline).toContain('"applicationKind" TEXT NOT NULL DEFAULT \'enterprise\'');
  });

  it("creates schema without mutating or deleting existing rows", () => {
    expect(baseline).not.toMatch(/^\s*(DROP|TRUNCATE|DELETE FROM|UPDATE )/im);
  });
});
