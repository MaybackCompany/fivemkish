import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const { findMany, findUnique, getSession, notFound } = vi.hoisted(() => ({
  findMany: vi.fn(),
  findUnique: vi.fn(),
  getSession: vi.fn(),
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));

vi.mock("@/lib/db", () => ({ db: { product: { findMany, findUnique } } }));
vi.mock("@/lib/permissions", () => ({ getSession }));
vi.mock("next/navigation", () => ({ notFound }));
vi.mock("next/headers", () => ({ cookies: vi.fn(async () => ({ get: vi.fn() })) }));
vi.mock("next-intl/server", () => ({
  getTranslations: vi.fn(async () => (key: string) => key),
}));

import { GET } from "@/app/api/products/route";
import { fetchStoreProducts } from "@/app/[locale]/services/fetch-store-products";
import ProductDetailPage, {
  generateMetadata,
} from "@/app/[locale]/(marketing)/store/[slug]/page";
import {
  isApprovedPublicProductSlug,
  publicProductPresentation,
} from "./public-product-catalog";

const arbitraryDigitalProduct = {
  id: "product-1",
  slug: "invented-result-pack",
  title: "Guaranteed result",
  description: "An administrator supplied this unreviewed claim.",
  price: 4_900,
  type: "bundle",
  powerUpCategory: null,
  outcomePromise: "Guaranteed in 48 hours",
  isLeadProduct: true,
  coverImage: null,
  pathTag: null,
  purchased: false,
};

const approvedXrayProduct = {
  ...arbitraryDigitalProduct,
  id: "xray-product",
  slug: "server-audit",
  type: "service",
  membershipRequired: false,
  isActive: true,
  isLeadProduct: false,
  pathTag: "server_owner",
  deliveryChannel: "ticket",
  ticketInstructions: "Share the required access.",
  coverImage: null,
};

describe("public product publication gate", () => {
  const originalDatabaseUrl = process.env.DATABASE_URL;

  beforeEach(() => {
    process.env.DATABASE_URL = "postgresql://configured";
    findMany.mockReset();
    findUnique.mockReset();
    getSession.mockReset();
    notFound.mockClear();
    getSession.mockResolvedValue(null);
  });

  afterEach(() => {
    if (originalDatabaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = originalDatabaseUrl;
  });

  it("allows only the reviewed Server X-Ray SKU and replaces mutable DB copy", () => {
    expect(isApprovedPublicProductSlug("server-audit")).toBe(true);
    expect(isApprovedPublicProductSlug(arbitraryDigitalProduct.slug)).toBe(false);

    expect(
      publicProductPresentation({
        ...arbitraryDigitalProduct,
        slug: "server-audit",
        type: "service",
        isLeadProduct: true,
        pathTag: "developer",
        deliveryChannel: "instant",
        ticketInstructions: "Guaranteed result in 24 hours",
        membershipRequired: false,
      }),
    ).toMatchObject({
      title: "FiveM Server X-Ray",
      description: expect.stringContaining("written technical audit"),
      outcomePromise: expect.stringContaining("prioritized"),
      isLeadProduct: false,
      pathTag: "server_owner",
      deliveryChannel: "ticket",
      ticketInstructions:
        "Share server access, your resource list, and the issue you want us to prioritize.",
    });
    expect(publicProductPresentation(arbitraryDigitalProduct)).toBeNull();
    expect(
      publicProductPresentation({
        ...arbitraryDigitalProduct,
        slug: "server-audit",
        type: "service",
      }),
    ).toBeNull();
    expect(
      publicProductPresentation({
        ...arbitraryDigitalProduct,
        slug: "server-audit",
        type: "service",
        membershipRequired: true,
      }),
    ).toBeNull();
  });

  it("withholds unreviewed DB products from both public catalog loaders", async () => {
    findMany.mockResolvedValue([arbitraryDigitalProduct]);
    await expect(fetchStoreProducts()).resolves.toEqual([]);

    findMany.mockResolvedValue([arbitraryDigitalProduct]);
    const response = await GET();
    await expect(response.json()).resolves.toEqual([]);
  });

  it("withholds unreviewed product detail metadata, HTML, and schema", async () => {
    findUnique.mockResolvedValue(arbitraryDigitalProduct);

    await expect(
      generateMetadata({ params: Promise.resolve({ locale: "en", slug: arbitraryDigitalProduct.slug }) }),
    ).resolves.toEqual({ title: "Store | FiveM Coach" });
    await expect(
      ProductDetailPage({ params: Promise.resolve({ locale: "en", slug: arbitraryDigitalProduct.slug }) }),
    ).rejects.toThrow("NEXT_NOT_FOUND");
    expect(notFound).toHaveBeenCalledOnce();
  });

  it("renders one seven-day X-Ray delivery contract without a generic 3-5 day promise", async () => {
    findUnique.mockResolvedValue(approvedXrayProduct);

    const html = renderToStaticMarkup(
      await ProductDetailPage({
        params: Promise.resolve({ locale: "en", slug: approvedXrayProduct.slug }),
      }),
    );

    expect(html).toContain("7 days");
    expect(html).toContain("Delivered within 7 days via your dashboard ticket");
    expect(html).not.toMatch(/3\s*[–-]\s*5 days/i);
  });
});
