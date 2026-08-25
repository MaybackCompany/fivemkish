import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { findMany } = vi.hoisted(() => ({ findMany: vi.fn() }));

vi.mock("@/lib/db", () => ({ db: { product: { findMany } } }));
vi.mock("next/cache", () => ({ unstable_cache: (loader: () => unknown) => loader }));

import { fetchPublicServiceSkus } from "./public-service-catalog";

describe("public services catalog availability", () => {
  const originalDatabaseUrl = process.env.DATABASE_URL;

  beforeEach(() => {
    findMany.mockReset();
  });

  afterEach(() => {
    if (originalDatabaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = originalDatabaseUrl;
  });

  it("disables purchasing when database configuration is absent", async () => {
    delete process.env.DATABASE_URL;

    await expect(fetchPublicServiceSkus()).resolves.toEqual({ skus: [], available: false });
    expect(findMany).not.toHaveBeenCalled();
  });

  it("disables purchasing when the configured catalog cannot be reached", async () => {
    process.env.DATABASE_URL = "mysql://configured-but-unreachable";
    findMany.mockRejectedValueOnce(new Error("offline"));

    await expect(fetchPublicServiceSkus()).resolves.toEqual({ skus: [], available: false });
  });

  it("enables purchasing only after a successful catalog query", async () => {
    process.env.DATABASE_URL = "mysql://configured";
    findMany.mockResolvedValueOnce([
      {
        id: "service-1",
        slug: "installation",
        title: "FiveM installation",
        price: 9900,
        outcomePromise: "A working installation",
        description: "Install and verify the server.",
        pathTag: "Server setup",
        deliveryChannel: "ticket",
        ticketInstructions: "Share access details securely.",
      },
    ]);

    const result = await fetchPublicServiceSkus();

    expect(result.available).toBe(true);
    expect(result.skus).toHaveLength(1);
    expect(result.skus[0]?.slug).toBe("installation");
  });

  it("uses the server catalog for qualification-first direct services", () => {
    const client = readFileSync("src/app/[locale]/services/ServicesClient.tsx", "utf8");
    const packages = readFileSync("src/app/[locale]/services/BuildPackagesBuy.tsx", "utf8");
    const seed = readFileSync("scripts/seed-addon-products.ts", "utf8");
    const catalog = readFileSync("src/lib/service-catalog.ts", "utf8");

    expect(client).not.toContain('fetch("/api/services")');
    expect(client).not.toContain("StoreMemberships");
    expect(client).not.toContain("ServiceStore");
    expect(client).not.toContain("/checkout?");
    expect(client).not.toContain("COACHING_SERVICES");
    expect(seed).toContain('slug: "coaching-session-60"');
    expect(seed).toContain('slug: "coaching-quarterly"');
    expect(seed).toContain("Twelve weeks and 24 sessions");
    expect(catalog).toContain('"coaching-session-60"');
    expect(catalog).toContain('"coaching-quarterly"');
    expect(client).toContain('const SERVICE_CART_STORAGE_KEY = "fivemcoach-service-cart"');
    expect(client).toContain("Review &amp; checkout");
    expect(client).toContain('aria-label="Project cart"');
    expect(client).toContain("services=${encodeURIComponent(selectedSlugs.join");
    expect(client).toContain('aria-label="Browse service categories"');
    expect(client).toContain("!py-0");
    expect(client).toContain('id={`service-${category}`}');
    expect(client).toContain('<MotifHeader sceneKey={service.slug} />');
    expect(client).not.toContain("operatorsForService");
    expect(client).not.toContain("Most popular");
    expect(packages).toContain('<ServiceTeamHeader operators={p.operators} note={p.delivery} className="min-h-[132px]" />');
    expect(client).toContain("From request to handoff, without hidden steps.");
    expect(client).not.toContain("lg:min-h-full");
    expect(client).toContain("From €{startingPrice}");
    expect(packages).toContain("onToggle(serviceSlug)");
    expect(packages).toContain("Added to project");
    expect(packages).not.toContain("/checkout?tier=enterprise");
    const page = readFileSync("src/app/[locale]/services/page.tsx", "utf8");
    expect(page).not.toContain("fetch-store-products");
    expect(page).not.toContain("initialProducts");
  });
});
