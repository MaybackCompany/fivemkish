"use client";

// Shared basket module for /store and /services — ONE cart across both
// surfaces (docs/DECISIONS.md "Marketplace (2026-07-10 evening grill)": basket
// scope). Pure extraction of StoreClient's original localStorage cart logic —
// same key/TTL so existing carts survive, same Record<id, qty> storage
// format. A membership line is just another productId key here later; this
// shape does not need to change to support it.

import { useCallback, useEffect, useState } from "react";
import {
  applyCartDiscount, nextTierProgress, subtotalTiersFor,
  type CartDiscountMethod, type SubtotalTier, type NextTierProgress,
} from "./cart-pricing";
import { localizedAddonMinor, PRICING } from "./pricing-matrix";
import type { Tier1Currency } from "@/i18n/config";

/** Storage format: productId -> qty. Kept for backward compat with existing carts. */
export type CartRecord = Record<string, number>;

/** A single basket line, for callers that want a typed shape instead of the raw record. */
export interface CartLine {
  productId: string;
  qty: number;
}

export type MembershipTierSlug = "pro" | "elite";
export type MembershipBilling = "monthly" | "yearly" | "lifetime";

/**
 * The ONE optional membership line a basket can hold (docs/DECISIONS.md
 * "Marketplace" basket-scope lock: max one membership, higher replaces
 * lower). Stored under the reserved `MEMBERSHIP_KEY` in the SAME localStorage
 * object as the product-qty record — existing numeric entries are untouched.
 */
export interface MembershipLine {
  kind: "membership";
  tierSlug: MembershipTierSlug;
  billing: MembershipBilling;
}

/** Raw storage shape: numeric product lines plus one reserved membership entry. */
type RawCartRecord = Record<string, number | MembershipLine>;

export const CART_KEY = "fmc_cart";
const CART_TS_KEY = "fmc_cart_ts";
// Reserved key for the membership line — not a valid Prisma cuid, so it can
// never collide with a real productId.
const MEMBERSHIP_KEY = "__membership";
// Carts older than this are cleared on load, so a stale cart (prices moved on)
// never resurfaces weeks later. The server always re-prices at checkout anyway.
const CART_TTL_MS = 7 * 24 * 60 * 60 * 1000;
// Fired on every mutation so every useCart() instance in the tab re-reads
// storage (native "storage" events don't fire in the tab that wrote them).
const CART_LOCAL_EVENT = "fmc-cart-updated";

function hasStorage(): boolean {
  return typeof localStorage !== "undefined";
}

const MEMBERSHIP_TIERS = new Set<MembershipTierSlug>(["pro", "elite"]);
const MEMBERSHIP_BILLINGS = new Set<MembershipBilling>(["monthly", "yearly", "lifetime"]);

function isMembershipLine(v: unknown): v is MembershipLine {
  if (!v || typeof v !== "object") return false;
  const line = v as Partial<MembershipLine>;
  return (
    line.kind === "membership" &&
    MEMBERSHIP_TIERS.has(line.tierSlug as MembershipTierSlug) &&
    MEMBERSHIP_BILLINGS.has(line.billing as MembershipBilling)
  );
}

/**
 * Reads the raw persisted record (product lines + membership), clearing it
 * first if past CART_TTL_MS. A cart whose `fmc_cart_ts` is missing/0 (legacy
 * carts written before the TTL existed, or any other way the stamp got lost)
 * would otherwise never expire — grandfather it in with a fresh timestamp
 * instead, so it starts a normal 7-day countdown from now without wiping the
 * lines that are already there (BUG B / F20).
 */
function loadRaw(): RawCartRecord {
  if (!hasStorage()) return {};
  try {
    const raw = localStorage.getItem(CART_KEY);
    const c = raw ? JSON.parse(raw) : null;
    const parsed: RawCartRecord = c && typeof c === "object" ? c : {};
    const ts = Number(localStorage.getItem(CART_TS_KEY) || 0);
    if (ts) {
      if (Date.now() - ts > CART_TTL_MS) {
        localStorage.removeItem(CART_KEY);
        localStorage.removeItem(CART_TS_KEY);
        return {};
      }
      return parsed;
    }
    if (Object.keys(parsed).length > 0) {
      try {
        localStorage.setItem(CART_TS_KEY, String(Date.now()));
      } catch {
        /* localStorage unavailable — cart stays untimestamped in memory */
      }
    }
    return parsed;
  } catch {
    return {};
  }
}

/** Reads the persisted cart's product lines only — ignores the reserved membership entry. */
export function loadCart(): CartRecord {
  const raw = loadRaw();
  const out: CartRecord = {};
  for (const [key, value] of Object.entries(raw)) {
    if (key === MEMBERSHIP_KEY) continue;
    if (typeof value === "number") out[key] = value;
  }
  return out;
}

/** Reads the persisted membership line, or null if absent/malformed. */
export function loadMembership(): MembershipLine | null {
  const v = loadRaw()[MEMBERSHIP_KEY];
  return isMembershipLine(v) ? v : null;
}

function persistRaw(raw: RawCartRecord): void {
  if (!hasStorage()) return;
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(raw));
    localStorage.setItem(CART_TS_KEY, String(Date.now()));
  } catch {
    /* localStorage unavailable (private mode) — cart stays in memory */
  }
}

/**
 * Persists product lines, preserving whatever membership entry is already
 * stored — this is what `clear()` calling `persist({})` relies on to drop the
 * one-time items after a combo checkout's leg 1 while keeping the membership
 * line for leg 2. Exported (not just used by the hook) so it's directly
 * testable without rendering React.
 */
export function persist(cart: CartRecord): void {
  const existingMembership = loadRaw()[MEMBERSHIP_KEY];
  const raw: RawCartRecord = { ...cart };
  if (isMembershipLine(existingMembership)) raw[MEMBERSHIP_KEY] = existingMembership;
  persistRaw(raw);
}

/** Persists the membership line (always replaces/removes), preserving whatever product lines are already stored. */
export function persistMembership(line: MembershipLine | null): void {
  const raw: RawCartRecord = { ...loadCart() };
  if (line) raw[MEMBERSHIP_KEY] = line;
  persistRaw(raw);
}

/**
 * Clears the membership line only (product lines survive) and notifies other
 * mounted `useCart()` instances in the tab. Direct storage helper — not a
 * hook — for one-shot callers like the checkout success page that clear the
 * basket after a subscription/tier purchase completes, outside React state.
 */
export function clearMembership(): void {
  persistMembership(null);
  if (typeof window !== "undefined") window.dispatchEvent(new Event(CART_LOCAL_EVENT));
}

/**
 * Clears product lines only (the membership line survives — see `persist`'s
 * contract) and notifies other mounted `useCart()` instances in the tab.
 * Direct storage helper for one-shot callers like the checkout success page
 * that clear the basket after a cart purchase completes.
 */
export function clearCartProducts(): void {
  persist({});
  if (typeof window !== "undefined") window.dispatchEvent(new Event(CART_LOCAL_EVENT));
}

/**
 * Comparable rank for a membership selection — tier dominates, billing cadence
 * breaks ties within the same tier. Higher rank = more "premium". Exposed so
 * callers that need to decide "does this replace what's already in the
 * basket" (docs/DECISIONS.md: higher membership replaces lower) don't have to
 * hardcode tier/billing order themselves. `setMembership` itself always
 * replaces unconditionally — an explicit user action doesn't need this check.
 */
const TIER_RANK: Record<MembershipTierSlug, number> = { pro: 0, elite: 1 };
const BILLING_RANK: Record<MembershipBilling, number> = { monthly: 0, yearly: 1, lifetime: 2 };
export function membershipRank(tierSlug: MembershipTierSlug, billing: MembershipBilling): number {
  return TIER_RANK[tierSlug] * 10 + BILLING_RANK[billing];
}

export interface MembershipUpdateResult {
  /** The membership line that IS (or remains) persisted after this call. */
  result: MembershipLine | null;
  /** False when a higher-ranked existing line blocked a lower-ranked incoming one. */
  applied: boolean;
}

/**
 * Decides whether `next` may replace `current` in the one-membership-max
 * basket (docs/DECISIONS.md "Marketplace" basket-scope lock: higher
 * membership replaces lower). Removal (`next === null`) is an explicit user
 * action and always applies. Equal rank replaces. Only a strictly HIGHER
 * current rank blocks a lower incoming selection — `current` is returned
 * unchanged with `applied: false` so callers can toast/no-op instead of
 * silently downgrading the basket.
 */
export function resolveMembershipUpdate(
  current: MembershipLine | null,
  next: MembershipLine | null,
): MembershipUpdateResult {
  if (!next) return { result: null, applied: true };
  if (!current) return { result: next, applied: true };
  const currentRank = membershipRank(current.tierSlug, current.billing);
  const nextRank = membershipRank(next.tierSlug, next.billing);
  if (currentRank > nextRank) return { result: current, applied: false };
  return { result: next, applied: true };
}

/** Display helpers so the cart drawer + rail cards render the SAME plan name / billing copy / price. */
export function membershipPlanName(tierSlug: MembershipTierSlug): string {
  return tierSlug === "elite" ? "Elite" : "Builder";
}

export function membershipBillingLabel(billing: MembershipBilling): string {
  switch (billing) {
    case "lifetime":
      return "Lifetime · one-time payment";
    case "yearly":
      return "per year";
    default:
      return "per month";
  }
}

/** Localized minor-unit price for a membership line, from the single-source PRICING matrix. */
export function membershipPriceMinor(
  tierSlug: MembershipTierSlug,
  billing: MembershipBilling,
  ccy: Tier1Currency,
): number {
  const row = PRICING[tierSlug];
  if (billing === "lifetime") return row.lifetime?.[ccy] ?? 0;
  if (billing === "yearly") return row.yearly[ccy];
  return row.monthly[ccy];
}

/**
 * Services/consultations fulfill ONE deliverable per purchase, so qty caps at
 * 1 (qty>1 would charge per unit but the webhook grants once). Guides stack
 * up to 20. The server re-clamps this in cart-checkout — this is the UX mirror.
 */
export function maxQtyFor(category: string): number {
  return category === "guides" ? 20 : 1;
}

/** Adds one unit of `productId`, clamped at `max`. Returns a new cart. */
export function addItem(cart: CartRecord, productId: string, max: number): CartRecord {
  return { ...cart, [productId]: Math.min((cart[productId] ?? 0) + 1, max) };
}

/** Sets `productId`'s qty (clamped at `max`, <=0 removes it). Returns a new cart. */
export function setQty(cart: CartRecord, productId: string, qty: number, max: number): CartRecord {
  const next = { ...cart };
  const clamped = Math.min(qty, max);
  if (clamped <= 0) delete next[productId];
  else next[productId] = clamped;
  return next;
}

/** Removes `productId` entirely. Returns a new cart. */
export function removeItem(cart: CartRecord, productId: string): CartRecord {
  const next = { ...cart };
  delete next[productId];
  return next;
}

/**
 * Applies `fn` to whatever is CURRENTLY PERSISTED (not a caller-held
 * snapshot) and persists the result. Two tabs mutating near-simultaneously
 * both read+write React state independently, so computing `next` from a
 * cached `prev` lets the second write silently clobber the first tab's line
 * (BUG A / F19) — re-reading here makes `loadCart()`'s TTL check (see
 * `loadRaw`) the mutation authority too, so an expired cart is dropped before
 * `fn` ever sees it (BUG B / F20). Exported so it's directly testable without
 * rendering the hook.
 */
export function mutateCart(fn: (prev: CartRecord) => CartRecord): CartRecord {
  const next = fn(loadCart());
  persist(next);
  return next;
}

/**
 * Applies `resolveMembershipUpdate` against whatever membership line is
 * CURRENTLY PERSISTED (not a caller-held snapshot) — mirrors `mutateCart`'s
 * fix for the same class of bug: a second tab holding a stale cached
 * membership (e.g. null, before its own storage listener has caught up)
 * would otherwise rank the incoming selection against that stale value and
 * silently let a lower membership replace a higher one another tab already
 * wrote. Re-reading here makes `loadMembership()` the mutation authority, the
 * same way `loadCart()` is for `mutateCart`. Exported so it's directly
 * testable without rendering the hook.
 */
export function mutateMembership(next: MembershipLine | null): MembershipUpdateResult {
  const update = resolveMembershipUpdate(loadMembership(), next);
  if (update.applied) persistMembership(update.result);
  return update;
}

/** Total unit count across all product lines (excludes membership). */
export function cartCount(cart: CartRecord): number {
  return Object.values(cart).reduce((n, q) => n + q, 0);
}

/** Basket badge count: product-line units plus the membership line, counted ONCE (not per billing period). */
export function basketCount(cart: CartRecord, membership: MembershipLine | null): number {
  return cartCount(cart) + (membership ? 1 : 0);
}

export interface UseCartResult {
  cart: CartRecord;
  membership: MembershipLine | null;
  /** Product-line count plus membership counted once — see `basketCount`. */
  count: number;
  add: (productId: string, max: number) => void;
  setQuantity: (productId: string, qty: number, max: number) => void;
  remove: (productId: string) => void;
  /** Clears product lines only — the membership line survives (it's a separate checkout leg). */
  clear: () => void;
  /**
   * Replaces the membership line, or removes it when `line` is null — UNLESS
   * an existing line outranks `line` (see `resolveMembershipUpdate`), in
   * which case the existing line is kept. Returns `{ applied }` so callers
   * can toast/no-op on rejection.
   */
  setMembership: (line: MembershipLine | null) => MembershipUpdateResult;
}

/**
 * Client hook over the shared localStorage basket. Two mounts of this hook in
 * the same tab (e.g. a card's "Add to basket" button and the drawer) stay in
 * sync via a local custom event; other tabs stay in sync via the native
 * "storage" event.
 */
export function useCart(): UseCartResult {
  const [cart, setCartState] = useState<CartRecord>({});
  const [membership, setMembershipState] = useState<MembershipLine | null>(null);

  useEffect(() => {
    setCartState(loadCart());
    setMembershipState(loadMembership());
    const onStorage = (e: StorageEvent) => {
      if (e.key === CART_KEY || e.key === null) {
        setCartState(loadCart());
        setMembershipState(loadMembership());
      }
    };
    const onLocal = () => {
      setCartState(loadCart());
      setMembershipState(loadMembership());
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener(CART_LOCAL_EVENT, onLocal);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(CART_LOCAL_EVENT, onLocal);
    };
  }, []);

  const mutate = useCallback((fn: (prev: CartRecord) => CartRecord) => {
    const next = mutateCart(fn);
    setCartState(next);
    if (typeof window !== "undefined") window.dispatchEvent(new Event(CART_LOCAL_EVENT));
  }, []);

  const add = useCallback((productId: string, max: number) => mutate((prev) => addItem(prev, productId, max)), [mutate]);
  const setQuantity = useCallback(
    (productId: string, qty: number, max: number) => mutate((prev) => setQty(prev, productId, qty, max)),
    [mutate],
  );
  const remove = useCallback((productId: string) => mutate((prev) => removeItem(prev, productId)), [mutate]);
  const clear = useCallback(() => mutate(() => ({})), [mutate]);
  const setMembership = useCallback((line: MembershipLine | null): MembershipUpdateResult => {
    const update = mutateMembership(line);
    if (update.applied) {
      setMembershipState(update.result);
      if (typeof window !== "undefined") window.dispatchEvent(new Event(CART_LOCAL_EVENT));
    }
    return update;
  }, []);

  return { cart, membership, count: basketCount(cart, membership), add, setQuantity, remove, clear, setMembership };
}

/** Minimal catalog shape basket pricing needs — a store Product or a services Service. */
export interface CatalogItem {
  id: string;
  slug: string;
  title: string;
  price: number; // USD cents, pre-localization
  type: string;
  purchased?: boolean;
}

export interface BasketLine extends CatalogItem {
  qty: number;
  maxQty: number;
  /** Localized per-unit price, minor units in `ccy`. */
  priceMinor: number;
}

export interface BasketPricing {
  lines: BasketLine[];
  count: number;
  subtotalMinor: number;
  discountMinor: number;
  discountPct: number;
  totalMinor: number;
  method: CartDiscountMethod;
  tiers: SubtotalTier[];
  progress: NextTierProgress | null;
}

/**
 * Derives basket lines + the discount ladder for `cart` against `catalog` — the
 * SAME basket rendered on both /store and /services (docs/DECISIONS.md
 * "Marketplace" basket-scope lock), so this is a pure function both surfaces
 * can call with whatever catalog data they have loaded. Drops cart entries
 * missing from `catalog` or already-purchased "guides" (can't be re-bought).
 */
export function computeBasketPricing(
  cart: CartRecord,
  catalog: Map<string, CatalogItem>,
  ccy: string,
  categoryOf: (item: CatalogItem) => string,
  memberTierSlug: string | null,
  isLifetime = false,
): BasketPricing {
  const lines: BasketLine[] = Object.keys(cart)
    .filter((id) => cart[id] > 0 && catalog.has(id))
    .map((id) => catalog.get(id)!)
    .filter((item) => !(item.purchased && categoryOf(item) === "guides"))
    .map((item) => ({
      ...item,
      qty: cart[item.id],
      maxQty: maxQtyFor(categoryOf(item)),
      priceMinor: localizedAddonMinor(item.price, ccy),
    }));
  const count = lines.reduce((n, l) => n + l.qty, 0);
  const subtotalMinor = lines.reduce((n, l) => n + l.priceMinor * l.qty, 0);
  const tiers = subtotalTiersFor(ccy);
  const discount = applyCartDiscount(subtotalMinor, { memberTierSlug, isLifetime, currency: ccy });
  const discountPct = Math.round(discount.rate * 100);
  const totalMinor = subtotalMinor - discount.discountMinor;
  const progress = nextTierProgress(subtotalMinor, ccy, discount.rate);
  return {
    lines, count, subtotalMinor, discountMinor: discount.discountMinor, discountPct, totalMinor,
    method: discount.method, tiers, progress,
  };
}

