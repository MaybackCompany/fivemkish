"use client";

// Digital products catalog (2026-07-20 storefront redesign): guides, courses,
// audits and bundles moved OFF the main /services page onto this dedicated
// page (owner spec: "Digital products should open on a separate catalog
// page"). Symmetrical equal-height grids, same glass cards, same SHARED
// basket: cart lines added here resolve on /services and vice versa, so the
// small cart wiring is mirrored from ServiceStore (services fetched only to
// resolve their basket lines, never rendered).

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useLocale } from "next-intl";
import { useSession } from "next-auth/react";
import { ArrowLeft, BookOpen, Boxes } from "lucide-react";
import { LoadingState } from "@/components/ui/LoadingState";
import { CtaIndicator } from "@/components/landing-v2/icons";
import { useCurrency } from "@/providers/CurrencyProvider";
import { localePathPrefix, isTier1Currency } from "@/i18n/config";
import { formatMinorUnits, localizedAddonMinor } from "@/lib/pricing-matrix";
import {
  useCart, computeBasketPricing, membershipPlanName, membershipBillingLabel, membershipPriceMinor, cartCount,
  maxQtyFor as cartMaxQtyFor,
  type CatalogItem,
} from "@/lib/cart-store";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { CartFab } from "@/components/cart/CartFab";
import { trackEvent } from "@/lib/analytics";
import { localizedPath } from "@/lib/member-navigation";
import { productCategory } from "@/app/[locale]/(marketing)/store/product-presentation";
import { ProductShelfCard, type ShelfProduct } from "../ProductShelfCard";
import type { Service } from "../ServiceCard";

interface ServicesResponse {
  gated: boolean;
  tier?: { slug: string; isLifetime: boolean };
  selectedPath?: string | null;
  services?: Service[];
}

function categoryOf(item: CatalogItem): string {
  return item.type === "service" || item.type === "consultation" ? "coaching" : "guides";
}

export default function DigitalClient({ initialProducts }: { initialProducts?: ShelfProduct[] }) {
  const locale = useLocale();
  const { data: authSession } = useSession();
  const [products, setProducts] = useState<ShelfProduct[]>(initialProducts ?? []);
  const [productsLoaded, setProductsLoaded] = useState(Boolean(initialProducts?.length));
  const [services, setServices] = useState<Service[]>([]);
  const [servicesLoaded, setServicesLoaded] = useState(false);
  const [tierSlug, setTierSlug] = useState<string | null>(null);
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const { currency } = useCurrency();
  const ccy = isTier1Currency(currency) ? currency : "AED";
  const { cart, membership, count: basketUnitCount, add: cartAdd, setQuantity: cartSetQuantity, setMembership } = useCart();

  useEffect(() => {
    fetch("/api/products")
      .then((r) => (r.ok ? r.json() : []))
      .then((d: ShelfProduct[]) => setProducts(Array.isArray(d) && d.length ? d : (initialProducts ?? [])))
      .catch(() => {})
      .finally(() => setProductsLoaded(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Service rows are fetched ONLY so service basket lines (added on /services)
  // resolve in the shared drawer here.
  useEffect(() => {
    fetch("/api/services")
      .then((r) => r.json())
      .then((d: ServicesResponse) => {
        setServices(d.services ?? []);
        setTierSlug(d.tier?.slug ?? null);
        setSelectedPath(d.selectedPath ?? null);
      })
      .catch(() => {})
      .finally(() => setServicesLoaded(true));
  }, []);

  const catalog = useMemo(() => {
    const map = new Map<string, CatalogItem>();
    for (const p of products) map.set(p.id, { id: p.id, slug: p.slug, title: p.title, price: p.price, type: p.type, purchased: p.purchased });
    for (const s of services) map.set(s.id, { id: s.id, slug: s.slug, title: s.title, price: s.price, type: "service", purchased: s.purchased });
    return map;
  }, [products, services]);
  const catalogReady = productsLoaded && servicesLoaded;
  const unresolvedCartIds = useMemo(() => {
    if (!catalogReady) return [];
    return Object.keys(cart).filter((id) => cart[id] > 0 && !catalog.has(id));
  }, [cart, catalog, catalogReady]);

  const basket = useMemo(
    () => computeBasketPricing(cart, catalog, ccy, categoryOf, tierSlug),
    [cart, catalog, ccy, tierSlug],
  );

  const productMaxQty = (p: ShelfProduct) => cartMaxQtyFor(productCategory(p.type));
  function addProduct(p: ShelfProduct) {
    cartAdd(p.id, productMaxQty(p));
    setCartOpen(true);
    trackEvent("add_to_cart", {
      product_id: p.id,
      slug: p.slug,
      price_minor: localizedAddonMinor(p.price, ccy),
      currency: ccy,
      surface: "services_digital",
    });
  }

  // Lead (recommended) products surface first; bundles get their own section.
  const bundles = useMemo(() => products.filter((p) => p.type === "bundle"), [products]);
  const guides = useMemo(() => {
    const rest = products.filter((p) => p.type !== "bundle");
    return [...rest.filter((p) => p.isLeadProduct), ...rest.filter((p) => !p.isLeadProduct)];
  }, [products]);

  const cartQS = Object.entries(cart)
    .filter(([, qty]) => qty > 0)
    .map(([id, qty]) => `${id}:${qty}`)
    .join(",");
  // Same path param ServiceStore sends — CheckoutClient's addon set + lead
  // payload key off it (critic finding: dropping it silently defaulted
  // developer-path buyers to server_owner).
  const checkoutPath: "server_owner" | "developer" =
    selectedPath === "developer" || selectedPath === "entrepreneur" ? "developer" : "server_owner";
  const checkoutHref = membership
    ? `${localePathPrefix(locale)}/checkout?${cartQS ? `cart=${encodeURIComponent(cartQS)}&` : ""}tier=${membership.tierSlug}&billing=${membership.billing}&path=${checkoutPath}&source=basket`
    : `${localePathPrefix(locale)}/checkout?cart=${encodeURIComponent(cartQS)}&source=services_digital`;
  const membershipDrawerLine = membership
    ? {
        planName: membershipPlanName(membership.tierSlug),
        billingLabel: membershipBillingLabel(membership.billing),
        priceMinor: membershipPriceMinor(membership.tierSlug, membership.billing, ccy),
        billing: membership.billing,
      }
    : null;

  return (
    <div className="checkout-brand relative min-h-screen bg-background">
      <div className="co-bg-grid co-bg-grid--page" aria-hidden />
      <div className="co-spotlight" aria-hidden />

      <main className="relative mx-auto max-w-[1192px] px-6 py-10 sm:py-14">
        <Link
          href={localizedPath(locale, "/services")}
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
          All services
        </Link>

        <header className="mx-auto mt-6 max-w-2xl text-center">
          <span className="co-eyebrow">
            <span className="co-dot" />
            Digital products
          </span>
          <h1 className="mt-3 font-display text-[28px] font-bold leading-tight tracking-[-0.02em] text-foreground sm:text-[34px]">
            Build it yourself, with the playbook in hand.
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-pretty text-[15px] leading-relaxed text-muted-foreground">
            Guides, templates and server-building resources from the team behind 60,000+ scripts.
            Instant access the moment you check out.
          </p>
        </header>

        {!productsLoaded && products.length === 0 ? (
          <div className="mt-12">
            <LoadingState size="panel" label="Loading digital products..." />
          </div>
        ) : (
          <div className="mt-12 space-y-12">
            {bundles.length > 0 && (
              <section aria-label="Bundles">
                <SectionHeading
                  Icon={Boxes}
                  title="Bundles"
                  hint="Curated multi-piece packs at one price, the best-value way in."
                />
                <div className="mt-5 grid auto-rows-fr grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {bundles.map((p) => (
                    <ProductShelfCard
                      key={p.id}
                      product={p}
                      locale={locale}
                      qty={cart[p.id] ?? 0}
                      maxQty={productMaxQty(p)}
                      onAdd={() => addProduct(p)}
                      onSetQty={(q) => cartSetQuantity(p.id, q, productMaxQty(p))}
                    />
                  ))}
                </div>
              </section>
            )}

            {guides.length > 0 && (
              <section aria-label="Guides and courses">
                <SectionHeading
                  Icon={BookOpen}
                  title="Guides & Courses"
                  hint="Learn it yourself, step by step."
                />
                <div className="mt-5 grid auto-rows-fr grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {guides.map((p) => (
                    <ProductShelfCard
                      key={p.id}
                      product={p}
                      locale={locale}
                      qty={cart[p.id] ?? 0}
                      maxQty={productMaxQty(p)}
                      onAdd={() => addProduct(p)}
                      onSetQty={(q) => cartSetQuantity(p.id, q, productMaxQty(p))}
                    />
                  ))}
                </div>
              </section>
            )}

            {bundles.length === 0 && guides.length === 0 && (
              <p className="py-16 text-center text-sm text-muted-foreground">
                No digital products are available right now.{" "}
                <Link href={localizedPath(locale, "/services")} className="font-medium text-foreground hover:underline">
                  Browse services instead
                  <CtaIndicator />
                </Link>
              </p>
            )}
          </div>
        )}
      </main>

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
          emptyCta={{ label: "Browse digital products", href: undefined }}
          onClose={() => setCartOpen(false)}
          onSetQty={(id, q) => cartSetQuantity(id, q, basket.lines.find((l) => l.id === id)?.maxQty ?? 1)}
        />
      )}
    </div>
  );
}

function SectionHeading({
  Icon,
  title,
  hint,
}: {
  Icon: typeof BookOpen;
  title: string;
  hint: string;
}) {
  return (
    <div className="flex items-end justify-between gap-4 border-b border-[var(--border)] pb-2.5">
      <div className="min-w-0">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--orange-soft)] text-accent" aria-hidden>
            <Icon className="h-4 w-4" />
          </span>
          <h2 className="font-display text-[16px] font-semibold tracking-[-0.01em] text-foreground">{title}</h2>
        </div>
        <p className="mt-1.5 pl-[38px] text-[13px] leading-relaxed text-muted-foreground">{hint}</p>
      </div>
    </div>
  );
}

