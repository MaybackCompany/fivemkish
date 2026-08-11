import { describe, it, expect, beforeEach } from "vitest";
import {
  CART_KEY,
  loadCart,
  loadMembership,
  persist,
  persistMembership,
  clearMembership,
  clearCartProducts,
  addItem,
  setQty,
  removeItem,
  cartCount,
  basketCount,
  membershipRank,
  resolveMembershipUpdate,
  maxQtyFor,
  computeBasketPricing,
  mutateCart,
  mutateMembership,
  type CartRecord,
  type CatalogItem,
  type MembershipLine,
} from "./cart-store";

// vitest.config.ts runs environment "node" (no jsdom), so localStorage isn't a
// real global here — mock it manually, same shape the browser exposes.
class MemoryStorage implements Storage {
  private store = new Map<string, string>();
  get length() {
    return this.store.size;
  }
  clear() {
    this.store.clear();
  }
  getItem(key: string) {
    return this.store.has(key) ? this.store.get(key)! : null;
  }
  key(index: number) {
    return Array.from(this.store.keys())[index] ?? null;
  }
  removeItem(key: string) {
    this.store.delete(key);
  }
  setItem(key: string, value: string) {
    this.store.set(key, value);
  }
}

beforeEach(() => {
  (globalThis as unknown as { localStorage: Storage }).localStorage = new MemoryStorage();
});

describe("addItem / setQty / removeItem (pure cart mutations)", () => {
  it("adds a new line at qty 1", () => {
    const next = addItem({}, "p1", 20);
    expect(next).toEqual({ p1: 1 });
  });

  it("increments an existing line", () => {
    const next = addItem({ p1: 2 }, "p1", 20);
    expect(next).toEqual({ p1: 3 });
  });

  it("clamps add at max", () => {
    const next = addItem({ p1: 20 }, "p1", 20);
    expect(next).toEqual({ p1: 20 });
  });

  it("setQty clamps at max", () => {
    const next = setQty({}, "p1", 99, 20);
    expect(next).toEqual({ p1: 20 });
  });

  it("setQty <=0 removes the line", () => {
    const next = setQty({ p1: 3, p2: 1 }, "p1", 0, 20);
    expect(next).toEqual({ p2: 1 });
  });

  it("removeItem drops the line, leaves others untouched", () => {
    const next = removeItem({ p1: 3, p2: 1 }, "p1");
    expect(next).toEqual({ p2: 1 });
  });

  it("never mutates the input cart", () => {
    const original: CartRecord = { p1: 1 };
    addItem(original, "p1", 20);
    setQty(original, "p1", 5, 20);
    removeItem(original, "p1");
    expect(original).toEqual({ p1: 1 });
  });

  it("cartCount sums all qty", () => {
    expect(cartCount({ p1: 2, p2: 3 })).toBe(5);
    expect(cartCount({})).toBe(0);
  });
});

describe("maxQtyFor", () => {
  it("caps guides at 20", () => {
    expect(maxQtyFor("guides")).toBe(20);
  });

  it("caps everything else (services/consultations/coaching/dfy) at 1", () => {
    expect(maxQtyFor("service")).toBe(1);
    expect(maxQtyFor("coaching")).toBe(1);
    expect(maxQtyFor("dfy")).toBe(1);
    expect(maxQtyFor("anything-unknown")).toBe(1);
  });
});

describe("loadCart", () => {
  it("returns {} when nothing is stored", () => {
    expect(loadCart()).toEqual({});
  });

  it("parses an existing fmc_cart entry (backward compat with the pre-extraction store)", () => {
    localStorage.setItem(CART_KEY, JSON.stringify({ prod_1: 2, prod_2: 1 }));
    localStorage.setItem("fmc_cart_ts", String(Date.now()));
    expect(loadCart()).toEqual({ prod_1: 2, prod_2: 1 });
  });

  it("clears and returns {} once the cart is past the 7-day TTL", () => {
    localStorage.setItem(CART_KEY, JSON.stringify({ prod_1: 2 }));
    const eightDaysAgo = Date.now() - 8 * 24 * 60 * 60 * 1000;
    localStorage.setItem("fmc_cart_ts", String(eightDaysAgo));
    expect(loadCart()).toEqual({});
    expect(localStorage.getItem(CART_KEY)).toBeNull();
  });

  it("keeps a cart still inside the TTL window", () => {
    localStorage.setItem(CART_KEY, JSON.stringify({ prod_1: 4 }));
    const sixDaysAgo = Date.now() - 6 * 24 * 60 * 60 * 1000;
    localStorage.setItem("fmc_cart_ts", String(sixDaysAgo));
    expect(loadCart()).toEqual({ prod_1: 4 });
  });

  it("falls back to {} on malformed JSON instead of throwing", () => {
    localStorage.setItem(CART_KEY, "{not-json");
    localStorage.setItem("fmc_cart_ts", String(Date.now()));
    expect(loadCart()).toEqual({});
  });
});

describe("mutateCart (BUG A / F19: re-reads persisted state, not a stale snapshot)", () => {
  it("merges into whatever is currently persisted, even if a caller's closure was captured before another write", () => {
    persist({ p1: 1 }); // tab A's baseline
    // Simulates tab B writing a line directly to storage after tab A's
    // closure captured its (now-stale) view of the cart.
    persist({ p1: 1, p2: 5 });
    const result = mutateCart((prev) => addItem(prev, "p3", 20));
    expect(result).toEqual({ p1: 1, p2: 5, p3: 1 });
    expect(loadCart()).toEqual({ p1: 1, p2: 5, p3: 1 });
  });

  it("drops an expired persisted cart before applying fn, instead of resurrecting stale lines (BUG B / F20 interaction)", () => {
    persist({ prod_1: 2 });
    localStorage.setItem("fmc_cart_ts", String(Date.now() - 8 * 24 * 60 * 60 * 1000));
    const result = mutateCart((prev) => addItem(prev, "prod_2", 20));
    expect(result).toEqual({ prod_2: 1 });
  });
});

describe("loadCart grandfathers a legacy cart with a missing/0 ts (BUG B / F20)", () => {
  it("stamps ts=now for a cart with lines but no ts, keeping the lines", () => {
    localStorage.setItem(CART_KEY, JSON.stringify({ prod_1: 2 }));
    expect(localStorage.getItem("fmc_cart_ts")).toBeNull();
    expect(loadCart()).toEqual({ prod_1: 2 });
    expect(localStorage.getItem("fmc_cart_ts")).not.toBeNull();
  });

  it("does not stamp ts when there is no stored cart to grandfather", () => {
    expect(loadCart()).toEqual({});
    expect(localStorage.getItem("fmc_cart_ts")).toBeNull();
  });

  it("a grandfathered cart still expires CART_TTL_MS after the stamped time", () => {
    localStorage.setItem(CART_KEY, JSON.stringify({ prod_1: 2 }));
    loadCart(); // grandfathers, stamping ts=now
    // Simulate 8 more days passing since the grandfathered stamp.
    localStorage.setItem("fmc_cart_ts", String(Date.now() - 8 * 24 * 60 * 60 * 1000));
    expect(loadCart()).toEqual({});
  });
});

describe("membershipRank", () => {
  it("orders tier above billing cadence (pro < elite regardless of billing)", () => {
    expect(membershipRank("pro", "lifetime")).toBeLessThan(membershipRank("elite", "monthly"));
  });

  it("orders billing cadence within the same tier: monthly < yearly < lifetime", () => {
    expect(membershipRank("pro", "monthly")).toBeLessThan(membershipRank("pro", "yearly"));
    expect(membershipRank("pro", "yearly")).toBeLessThan(membershipRank("pro", "lifetime"));
    expect(membershipRank("elite", "monthly")).toBeLessThan(membershipRank("elite", "lifetime"));
  });
});

describe("resolveMembershipUpdate — higher membership replaces lower", () => {
  const elite: MembershipLine = { kind: "membership", tierSlug: "elite", billing: "monthly" };
  const proMonthly: MembershipLine = { kind: "membership", tierSlug: "pro", billing: "monthly" };
  const proLifetime: MembershipLine = { kind: "membership", tierSlug: "pro", billing: "lifetime" };

  it("high-then-low: a higher existing line blocks a lower incoming one, keeping the existing line", () => {
    const result = resolveMembershipUpdate(elite, proMonthly);
    expect(result).toEqual({ result: elite, applied: false });
  });

  it("low-then-high: a lower existing line is replaced by a higher incoming one", () => {
    const result = resolveMembershipUpdate(proMonthly, elite);
    expect(result).toEqual({ result: elite, applied: true });
  });

  it("equal rank replaces (the incoming selection wins, even though rank ties)", () => {
    const other: MembershipLine = { kind: "membership", tierSlug: "pro", billing: "monthly" };
    const result = resolveMembershipUpdate(proMonthly, other);
    expect(result).toEqual({ result: other, applied: true });
    expect(result.result).toBe(other); // the NEW object, not the old one
  });

  it("cross-tier: tier dominates billing (elite monthly outranks pro lifetime)", () => {
    const result = resolveMembershipUpdate(elite, proLifetime);
    expect(result).toEqual({ result: elite, applied: false });
  });

  it("cross-tier: a higher tier at a lower cadence still replaces a lower tier at its best cadence", () => {
    const result = resolveMembershipUpdate(proLifetime, elite);
    expect(result).toEqual({ result: elite, applied: true });
  });

  it("no existing line: anything applies", () => {
    expect(resolveMembershipUpdate(null, proMonthly)).toEqual({ result: proMonthly, applied: true });
  });

  it("removal (next=null) always applies, regardless of the existing line's rank", () => {
    expect(resolveMembershipUpdate(elite, null)).toEqual({ result: null, applied: true });
  });
});

describe("mutateMembership (re-reads persisted state, not a stale caller snapshot)", () => {
  it("blocks a stale-tab downgrade: ranks the incoming line against what's PERSISTED, not a cached null", () => {
    // Tab A applies elite (persisted).
    persistMembership({ kind: "membership", tierSlug: "elite", billing: "monthly" });
    // Tab B's cached React state is still null (its storage listener hasn't
    // caught up yet) — if it ranked against that stale cache, this pro
    // selection would silently win and downgrade the basket.
    const update = mutateMembership({ kind: "membership", tierSlug: "pro", billing: "monthly" });
    expect(update).toEqual({
      result: { kind: "membership", tierSlug: "elite", billing: "monthly" },
      applied: false,
    });
    expect(loadMembership()).toEqual({ kind: "membership", tierSlug: "elite", billing: "monthly" });
  });

  it("applies a higher incoming line over whatever is currently persisted", () => {
    persistMembership({ kind: "membership", tierSlug: "pro", billing: "monthly" });
    const update = mutateMembership({ kind: "membership", tierSlug: "elite", billing: "yearly" });
    expect(update).toEqual({ result: { kind: "membership", tierSlug: "elite", billing: "yearly" }, applied: true });
    expect(loadMembership()).toEqual({ kind: "membership", tierSlug: "elite", billing: "yearly" });
  });

  it("removal (next=null) always applies and persists, regardless of the persisted line's rank", () => {
    persistMembership({ kind: "membership", tierSlug: "elite", billing: "lifetime" });
    const update = mutateMembership(null);
    expect(update).toEqual({ result: null, applied: true });
    expect(loadMembership()).toBeNull();
  });
});

describe("clearMembership / clearCartProducts (one-shot storage helpers)", () => {
  it("clearMembership drops the membership line, keeps product lines", () => {
    persist({ prod_1: 2 });
    persistMembership({ kind: "membership", tierSlug: "elite", billing: "yearly" });
    clearMembership();
    expect(loadMembership()).toBeNull();
    expect(loadCart()).toEqual({ prod_1: 2 });
  });

  it("clearCartProducts drops product lines, keeps the membership line", () => {
    persist({ prod_1: 2 });
    persistMembership({ kind: "membership", tierSlug: "pro", billing: "monthly" });
    clearCartProducts();
    expect(loadCart()).toEqual({});
    expect(loadMembership()).toEqual({ kind: "membership", tierSlug: "pro", billing: "monthly" });
  });
});

describe("membership line persistence (replace-lower / remove / backward-compat)", () => {
  it("persistMembership replaces a lower membership with a higher one", () => {
    persistMembership({ kind: "membership", tierSlug: "pro", billing: "monthly" });
    expect(loadMembership()).toEqual({ kind: "membership", tierSlug: "pro", billing: "monthly" });

    persistMembership({ kind: "membership", tierSlug: "elite", billing: "yearly" });
    expect(loadMembership()).toEqual({ kind: "membership", tierSlug: "elite", billing: "yearly" });
  });

  it("persistMembership(null) removes the membership line", () => {
    persistMembership({ kind: "membership", tierSlug: "elite", billing: "lifetime" });
    expect(loadMembership()).not.toBeNull();

    persistMembership(null);
    expect(loadMembership()).toBeNull();
  });

  it("keeps product lines untouched when the membership line changes", () => {
    persist({ prod_1: 2 });
    persistMembership({ kind: "membership", tierSlug: "pro", billing: "monthly" });
    expect(loadCart()).toEqual({ prod_1: 2 });
    expect(loadMembership()).toEqual({ kind: "membership", tierSlug: "pro", billing: "monthly" });
  });

  it("persist(cart) (product-line clear) preserves an existing membership line", () => {
    persist({ prod_1: 3 });
    persistMembership({ kind: "membership", tierSlug: "elite", billing: "monthly" });
    persist({}); // simulates useCart().clear() after a combo checkout's leg 1
    expect(loadCart()).toEqual({});
    expect(loadMembership()).toEqual({ kind: "membership", tierSlug: "elite", billing: "monthly" });
  });

  it("backward-compat: loadCart ignores the reserved membership key, existing numeric entries parse fine", () => {
    localStorage.setItem(
      CART_KEY,
      JSON.stringify({
        prod_1: 2,
        prod_2: 1,
        __membership: { kind: "membership", tierSlug: "elite", billing: "yearly" },
      }),
    );
    localStorage.setItem("fmc_cart_ts", String(Date.now()));
    expect(loadCart()).toEqual({ prod_1: 2, prod_2: 1 });
    expect(loadMembership()).toEqual({ kind: "membership", tierSlug: "elite", billing: "yearly" });
  });

  it("loadMembership ignores a malformed/unknown-shape reserved entry instead of throwing", () => {
    localStorage.setItem(CART_KEY, JSON.stringify({ prod_1: 1, __membership: { tierSlug: "enterprise" } }));
    localStorage.setItem("fmc_cart_ts", String(Date.now()));
    expect(loadMembership()).toBeNull();
    expect(loadCart()).toEqual({ prod_1: 1 });
  });
});

describe("basketCount", () => {
  const membership: MembershipLine = { kind: "membership", tierSlug: "pro", billing: "monthly" };

  it("counts the membership line ONCE, added to the product-line unit count", () => {
    expect(basketCount({ p1: 2, p2: 3 }, membership)).toBe(6);
  });

  it("excludes the membership line entirely when absent", () => {
    expect(basketCount({ p1: 2 }, null)).toBe(2);
  });

  it("counts a membership-only basket as 1", () => {
    expect(basketCount({}, membership)).toBe(1);
  });
});

describe("computeBasketPricing", () => {
  const catalog = new Map<string, CatalogItem>([
    ["guide_1", { id: "guide_1", slug: "guide-1", title: "Guide 1", price: 10000, type: "bundle" }],
    ["service_1", { id: "service_1", slug: "service-1", title: "Service 1", price: 5000, type: "service" }],
    ["owned_guide", { id: "owned_guide", slug: "owned", title: "Owned", price: 3000, type: "bundle", purchased: true }],
  ]);
  const categoryOf = (item: CatalogItem) => (item.type === "bundle" ? "guides" : "coaching");

  it("drops cart entries missing from the catalog", () => {
    const result = computeBasketPricing({ ghost: 2 }, catalog, "EUR", categoryOf, null);
    expect(result.lines).toHaveLength(0);
    expect(result.count).toBe(0);
  });

  it("drops already-purchased guides even if still in localStorage", () => {
    const result = computeBasketPricing({ owned_guide: 1 }, catalog, "EUR", categoryOf, null);
    expect(result.lines).toHaveLength(0);
  });

  it("sums eligible lines and caps qty by category via maxQtyFor", () => {
    const result = computeBasketPricing({ guide_1: 2, service_1: 1 }, catalog, "EUR", categoryOf, null);
    expect(result.lines.map((l) => l.id).sort()).toEqual(["guide_1", "service_1"]);
    expect(result.lines.find((l) => l.id === "guide_1")?.maxQty).toBe(20);
    expect(result.lines.find((l) => l.id === "service_1")?.maxQty).toBe(1);
    expect(result.count).toBe(3);
    expect(result.subtotalMinor).toBeGreaterThan(0);
  });

  it("applies the member discount when a tier slug is passed", () => {
    const guest = computeBasketPricing({ guide_1: 3 }, catalog, "EUR", categoryOf, null);
    const elite = computeBasketPricing({ guide_1: 3 }, catalog, "EUR", categoryOf, "elite");
    expect(elite.discountPct).toBeGreaterThanOrEqual(guest.discountPct);
    expect(elite.totalMinor).toBeLessThanOrEqual(guest.totalMinor);
  });
});

