import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const originalDatabaseUrl = process.env.DATABASE_URL;
const globalWithPrisma = globalThis as typeof globalThis & {
  prisma?: unknown;
};

describe("database client initialization", () => {
  beforeEach(() => {
    delete process.env.DATABASE_URL;
    delete globalWithPrisma.prisma;
    vi.resetModules();
  });

  afterEach(() => {
    if (originalDatabaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = originalDatabaseUrl;
    delete globalWithPrisma.prisma;
    vi.resetModules();
  });

  it("can be imported during a build without production database secrets", async () => {
    const module = await import("@/lib/db");

    expect(module.db).toBeDefined();
    expect(() => Reflect.get(module.db, "user")).toThrow(
      "DATABASE_URL is required before the application can access the database.",
    );
  });
});
