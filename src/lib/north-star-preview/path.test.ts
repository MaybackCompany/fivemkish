import { describe, expect, it } from "vitest";

import { isNorthStarPreviewPath } from "@/lib/north-star-preview/path";

describe("north-star preview path boundary", () => {
  it.each([
    "/admin/north-star",
    "/admin/north-star/pricing?path=server",
    "/es/admin/north-star/developers",
    "/pt-BR/admin/north-star/tebex-stores#score",
    "https://fivemcoach.com/fr/admin/north-star/server-owners",
  ])("recognizes internal preview traffic: %s", (value) => {
    expect(isNorthStarPreviewPath(value)).toBe(true);
  });

  it.each([
    "/admin",
    "/admin/north-starred",
    "/north-star",
    "/pricing?next=/admin/north-star",
    "https://fivemcoach.com/admin/products",
  ])("does not suppress non-preview traffic: %s", (value) => {
    expect(isNorthStarPreviewPath(value)).toBe(false);
  });
});

