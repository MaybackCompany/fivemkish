"use client";

// The reusable storefront body — 2026-07-20 storefront REDESIGN
// (docs/plans/SERVICES-STOREFRONT-REDESIGN-PLAN.md): the shelf layout is
// replaced by symmetrical equal-height GRIDS grouped by the spec's five
// display groups (storefront-presentation.ts). Sibling SKUs render as ONE
// variant picker card each; Monthly Support renders as a two-plan comparison
// block. Digital products (guides/courses/bundles) moved to /services/digital
// — this component still fetches /api/products, but ONLY so basket lines
// added over there stay resolvable in the shared cart drawer here.
// Full cart wiring (FAB + drawer + checkout href) unchanged from the merge.

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useLocale } from "next-intl";
import { useSession } from "next-auth/react";
import { LoadingState } from "@/components/ui/LoadingState";
import { useCurrency } from "@/providers/CurrencyProvider";
import { localePathPrefix, isTier1Currency } from "@/i18n/config";
import { formatMinorUnits, localizedAddonMinor } from "@/lib/pricing-matrix";
import {
  useCart, computeBasketPricing, membershipPlanName, membershipBillingLabel, membershipPriceMinor, cartCount,
  type CatalogItem,
} from "@/lib/cart-store";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { CartFab } from "@/components/cart/CartFab";
import { trackEvent } from "@/lib/analytics";
import { isPublicStorefront, storefrontMeta } from "@/lib/service-catalog";
import { localizedPath } from "@/lib/member-navigation";
import type { Service, MemberTier } from "./ServiceCard";
import { ServiceCard } from "./ServiceCard";
import { VariantServiceCard } from "./VariantServiceCard";
import { RetainerCompare } from "./RetainerCompare";
import { ServicesEmptyState } from "./ServicesEmptyState";
import type { ShelfProduct } from "./ProductShelfCard";
import { CATEGORY_ICON } from "./category-icons";
import {
  DISPLAY_GROUPS,
  VARIANT_GROUPS,
  VARIANT_SLUGS,
  RETAINER_SLUGS,
  type DisplayGroup,
  type DisplayGroupKey,
} from "./storefront-presentation";

interface ServicesResponse {
  gated: boolean;
  reason?: string;
  tier?: { slug: string; name: string; cadence: "monthly" | "quarterly" | "yearly" | "lifetime" | null; isLifetime: boolean };
  accessLevel?: number;
  ownsEnterprise?: boolean;
  selectedPath?: string | null;
  services?: Service[];
}

// Cart-pricing category mapper shared with the drawer: services/consultations
// fulfill one deliverable per purchase (cap 1); guides stack (cap 20).
function categoryOf(item: CatalogItem): string {
  return item.type === "service" || item.type === "consultation" ? "coaching" : "guides";
}

type CategoryFilter = "all" | DisplayGroupKey;

export interface ServiceStoreProps {
  /** Server-fetched PUBLIC service catalog (page.tsx's own DB query) so first
   * paint carries real content instead of a loading skeleton. */
  initialServices?: Service[];
  /** Server-fetched digital catalog — NOT rendered here; seeds the cart
   * catalog so persisted guide/bundle basket lines price on first paint. */
  initialProducts?: ShelfProduct[];
  /** Tighter vertical rhythm when embedded as a page SECTION. */
  compact?: boolean;
}

export function ServiceStore({ initialServices, initialProducts, compact = false }: ServiceStoreProps) {
  const locale = useLocale();
  const { data: authSession } = useSession();
  const [data, setData] = useState<ServicesResponse | null>(
    initialServices && initialServices.length > 0 ? { gated: true, services: initialServices } : null,
  );
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [storeProducts, setStoreProducts] = useState<ShelfProduct[]>(initialProducts ?? []);
  const [storeProductsLoaded, setStoreProductsLoaded] = useState(Boolean(initialProducts?.length));
  const [cartOpen, setCartOpen] = useState(false);
  const { currency } = useCurrency();
  const ccy = isTier1Currency(currency) ? currency : "AED";
  const { cart, membership, count: basketUnitCount, add: cartAdd, setQuantity: cartSetQuantity, setMembership } = useCart();

  useEffect(() => {
    fetch("/api/services")
      .then((r) => r.json())
      .then((d: ServicesResponse) => setData(d))
      .catch(() => setData((prev) => (prev?.services?.length ? prev : { gated: true, reason: "error" })))
      .finally(() => setLoading(false));
  }, []);

  // Digital products render on /services/digital now, but the SHARED basket
  // can hold them — fetch the catalog so their drawer lines resolve here.
  useEffect(() => {
    fetch("/api/products")
      .then((r) => (r.ok ? r.json() : []))
      .then((d: ShelfProduct[]) => setStoreProducts(Array.isArray(d) ? d : []))
      .catch(() => {})
      .finally(() => setStoreProductsLoaded(true));
  }, []);

  const catalog = useMemo(() => {
    const map = new Map<string, CatalogItem>();
    for (const p of storeProducts) map.set(p.id, { id: p.id, slug: p.slug, title: p.title, price: p.price, type: p.type, purchased: p.purchased });
    for (const s of data?.services ?? []) map.set(s.id, { id: s.id, slug: s.slug, title: s.title, price: s.price, type: "service", purchased: s.purchased });
    return map;
  }, [storeProducts, data]);
  const catalogReady = !loading && storeProductsLoaded;
  const unresolvedCartIds = useMemo(() => {
    if (!catalogReady) return [];
    return Object.keys(cart).filter((id) => cart[id] > 0 && !catalog.has(id));
  }, [cart, catalog, catalogReady]);

  const basket = useMemo(
    () => computeBasketPricing(cart, catalog, ccy, categoryOf, data?.tier?.slug ?? null),
    [cart, catalog, ccy, data],
  );

  function addToBasket(service: Service) {
    cartAdd(service.id, 1);
    setCartOpen(true);
    trackEvent("add_to_cart", {
      product_id: service.id,
      slug: service.slug,
      price_minor: localizedAddonMinor(service.price, ccy),
      currency: ccy,
      surface: "services",
    });
  }

  // Public storefront only (isPublicStorefront) — member-only coaching SKUs
  // never render here even for signed-in members.
  const publicServices = useMemo(
    () => (data?.services ?? []).filter((s) => isPublicStorefront(s.slug)),
    [data],
  );

  /** slug -> Service, for variant pickers + the retainer comparison. */
  const bySlug = useMemo(() => {
    const map = new Map<string, Service>();
    for (const s of publicServices) map.set(s.slug, s);
    return map;
  }, [publicServices]);

  // Plain grid cards per display group: every public SKU that is NOT claimed
  // by a variant picker or the retainer block, ascending price (locked order).
  const plainByGroup = useMemo(() => {
    const groups = new Map<DisplayGroupKey, Service[]>();
    for (const g of DISPLAY_GROUPS) groups.set(g.key, []);
    for (const s of publicServices) {
      if (VARIANT_SLUGS.has(s.slug) || RETAINER_SLUGS.has(s.slug)) continue;
      const meta = storefrontMeta(s.slug);
      if (!meta) continue;
      const group = DISPLAY_GROUPS.find((g) => g.categories.includes(meta.category));
      if (group) groups.get(group.key)?.push(s);
    }
    for (const g of DISPLAY_GROUPS) groups.get(g.key)?.sort((a, b) => a.price - b.price);
    return groups;
  }, [publicServices]);

  const groupHasContent = (g: DisplayGroup): boolean => {
    if ((plainByGroup.get(g.key)?.length ?? 0) > 0) return true;
    if (VARIANT_GROUPS.some((v) => v.group === g.key && v.options.some((o) => bySlug.has(o.slug)))) return true;
    if (g.key === "support" && [...RETAINER_SLUGS].some((slug) => bySlug.has(slug))) return true;
    return false;
  };

  const visibleGroups = useMemo(
    () => DISPLAY_GROUPS.filter((g) => (category === "all" || g.key === category) && groupHasContent(g)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [category, plainByGroup, bySlug],
  );

  const memberTier: MemberTier | null = data?.tier
    ? { slug: data.tier.slug, isLifetime: data.tier.isLifetime }
    : null;

  const checkoutPath: "server_owner" | "developer" =
    data?.selectedPath === "developer" || data?.selectedPath === "entrepreneur" ? "developer" : "server_owner";

  const cartQS = Object.entries(cart)
    .filter(([, qty]) => qty > 0)
    .map(([id, qty]) => `${id}:${qty}`)
    .join(",");
  const checkoutHref = membership
    ? `${localePathPrefix(locale)}/checkout?${cartQS ? `cart=${encodeURIComponent(cartQS)}&` : ""}tier=${membership.tierSlug}&billing=${membership.billing}&path=${checkoutPath}&source=basket`
    : `${localePathPrefix(locale)}/checkout?cart=${encodeURIComponent(cartQS)}&source=services`;
  const membershipDrawerLine = membership
    ? {
        planName: membershipPlanName(membership.tierSlug),
        billingLabel: membershipBillingLabel(membership.billing),
        priceMinor: membershipPriceMinor(membership.tierSlug, membership.billing, ccy),
        billing: membership.billing,
      }
    : null;

  const chipsMargin = compact ? "mb-5" : "mb-6";
  const sectionGap = compact ? "space-y-10" : "space-y-12";

  const chipClass = (active: boolean) =>
    `cursor-pointer rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
      active
        ? "border-accent bg-accent text-accent-foreground"
        : "border-[var(--border-strong)] text-muted-foreground hover:text-foreground"
    }`;

  if (loading && !data) {
    return <LoadingState size="panel" label="Loading services..." />;
  }

  const totalPublicCount = publicServices.length;

  return (
    <div>
      {/* Category filter chips: All + the 5 spec display groups + a link chip
          out to the digital catalog page. */}
      <div className={chipsMargin}>
        <div role="group" aria-label="Filter the catalog by category" className="flex flex-wrap gap-1.5">
          <button type="button" onClick={() => setCategory("all")} aria-pressed={category === "all"} className={chipClass(category === "all")}>
            All
          </button>
          {DISPLAY_GROUPS.map((g) => (
            <button key={g.key} type="button" onClick={() => setCategory(g.key)} aria-pressed={category === g.key} className={chipClass(category === g.key)}>
              {g.label}
            </button>
          ))}
          <Link href={localizedPath(locale, "/services/digital")} className={chipClass(false)}>
            Digital Products
          </Link>
        </div>
        {category !== "all" && (
          <p className="mt-2.5 text-[13px] text-muted-foreground">
            {DISPLAY_GROUPS.find((g) => g.key === category)?.blurb}
          </p>
        )}
      </div>

      {totalPublicCount === 0 ? (
        <ServicesEmptyState locale={locale} hasAnyServices={false} onResetFilter={() => setCategory("all")} />
      ) : visibleGroups.length === 0 ? (
        <ServicesEmptyState locale={locale} hasAnyServices onResetFilter={() => setCategory("all")} />
      ) : (
        <div className={sectionGap}>
          {visibleGroups.map((g) => {
            const plain = plainByGroup.get(g.key) ?? [];
            const variants = VARIANT_GROUPS.filter(
              (v) => v.group === g.key && v.options.some((o) => bySlug.has(o.slug)),
            );
            const GroupIcon = CATEGORY_ICON[g.categories[0]];
            return (
              <section key={g.key} id={`group-${g.key}`} className="scroll-mt-24">
                <div className="mb-4 flex items-end justify-between gap-4 border-b border-[var(--border)] pb-2.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2.5">
                      <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--orange-soft)] text-accent" aria-hidden>
                        <GroupIcon className="h-4 w-4" />
                      </span>
                      <h3 className="font-display text-[16px] font-semibold tracking-[-0.01em] text-foreground">{g.label}</h3>
                    </div>
                    <p className="mt-1.5 pl-[38px] text-[13px] leading-relaxed text-muted-foreground">
                      {g.blurb}
                    </p>
                  </div>
                </div>

                {g.key === "support" ? (
                  <RetainerCompare services={bySlug} locale={locale} />
                ) : (
                  <div className="grid auto-rows-fr grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {plain.map((service) => (
                      <ServiceCard
                        key={service.id}
                        service={service}
                        locale={locale}
                        inCart={Boolean(cart[service.id])}
                        memberTier={memberTier}
                        onAddToBasket={() => addToBasket(service)}
                      />
                    ))}
                    {variants.map((v) => (
                      <VariantServiceCard
                        key={v.key}
                        group={v}
                        services={bySlug}
                        locale={locale}
                        cart={cart}
                        memberTier={memberTier}
                        onAddToBasket={addToBasket}
                      />
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      <CartFab
        count={basketUnitCount}
        totalLabel={formatMinorUnits(basket.totalMinor, ccy)}
        open={cartOpen}
        onOpen={() => setCartOpen(true)}
        membershipOnly={Boolean(membership) && cartCount(cart) === 0}
        pricingReady={catalogReady}
      />
      {cartOpen && (
        <CartDrawer
          ccy={ccy}
          source="services"
          lines={basket.lines.map((l) => ({
            productId: l.id,
            slug: l.slug,
            title: l.title,
            meta: `${formatMinorUnits(l.priceMinor, ccy)} · one-time`,
            priceMinor: l.priceMinor,
            qty: l.qty,
            maxQty: l.maxQty,
          }))}
          unavailableLines={unresolvedCartIds.map((id) => ({ productId: id, qty: cart[id] }))}
          membership={membershipDrawerLine}
          onRemoveMembership={() => setMembership(null)}
          userEmail={authSession?.user?.email ?? null}
          subtotalMinor={basket.subtotalMinor}
          discountMinor={basket.discountMinor}
          discountPct={basket.discountPct}
          totalMinor={basket.totalMinor}
          method={basket.method}
          tiers={basket.tiers}
          progress={basket.progress}
          checkoutHref={checkoutHref}
          emptyCta={{ label: "Browse services", href: undefined }}
          onClose={() => setCartOpen(false)}
          onSetQty={(id, q) => cartSetQuantity(id, q, basket.lines.find((l) => l.id === id)?.maxQty ?? 1)}
        />
      )}
    </div>
  );
}

export default ServiceStore;

