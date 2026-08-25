import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "../src/generated/prisma/client";

import { seedAddonProducts } from "./seed-addon-products";
import { seedScriptBuilds } from "./seed-script-builds";

function fakeClient() {
  const create = vi.fn();
  const update = vi.fn();
  const upsert = vi.fn();
  return {
    client: {
      product: {
        findUnique: vi.fn(async () => ({ isActive: false, description: "Existing draft" })),
        create,
        update,
        upsert,
      },
      $disconnect: vi.fn(),
    } as unknown as PrismaClient,
    create,
    update,
    upsert,
  };
}

describe("product seed publication boundary", () => {
  it("keeps every unreviewed catalog row inactive even when legacy callers request activation", async () => {
    const { client, create } = fakeClient();
    vi.mocked(client.product.findUnique).mockResolvedValue(null);

    await seedAddonProducts(client, { activateNew: true });

    const catalogWrites = create.mock.calls.map(([argument]) => argument);
    expect(catalogWrites.length).toBeGreaterThan(1);
    expect(
      catalogWrites.filter((argument) => argument.data.isActive === true).map((argument) => argument.data.slug),
    ).toEqual(["server-audit"]);
  });

  it("retires unreviewed rows that were already active", async () => {
    const { client, update } = fakeClient();
    vi.mocked(client.product.findUnique).mockResolvedValue({
      isActive: true,
      description: "Unreviewed live copy",
    } as never);

    await seedAddonProducts(client, { activateNew: true });

    const unreviewedUpdates = update.mock.calls
      .map(([argument]) => argument)
      .filter((argument) => argument.where.slug !== "server-audit");
    expect(unreviewedUpdates.length).toBeGreaterThan(1);
    expect(unreviewedUpdates.every((argument) => argument.data.isActive === false)).toBe(true);
  });

  it("seeds script-build products as unpublished drafts", async () => {
    const { client, upsert } = fakeClient();

    await seedScriptBuilds(client);

    expect(upsert).toHaveBeenCalledTimes(3);
    for (const [argument] of upsert.mock.calls) {
      expect(argument.create.isActive).toBe(false);
      expect(argument.update.isActive).toBe(false);
    }
  });
});
