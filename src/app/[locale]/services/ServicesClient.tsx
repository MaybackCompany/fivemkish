"use client";

import { useEffect, useMemo, useState } from "react";

// Qualification-first public services page. Direct service, retainer and build
// requests start at /apply; approved-purchase checkout stays behind that flow.
// copy deck: docs/plans/SERVICES-STOREFRONT-REDESIGN-PLAN.md +
// SERVICES-STOREFRONT-COPY-DECK.md). Structure:
//   1. hero (deck copy, packages primary CTA + services secondary)
//   2. trust bar (4 items: real proof + scope + guarantee)
//   3. Done-for-you packages (glass 3-card grid + guarantee strip)
//   4. individual services (qualification-first catalog)
//   5. digital products band -> /services/digital
//   6. how it works (visible 3 steps)
//   7. FAQ "Clear scope. No surprises." (5 items, guarantee objection answered)
//   8. final CTA (scope call + Discord)
// /build-my-fivem-server, /build and /store still 301 here via src/proxy.ts.

import { useLocale } from "next-intl";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Handshake,
  Code2,
  FileCheck,
  PackageOpen,
  ReceiptText,
  ServerCog,
  Shield,
  ShoppingBag,
  ShoppingCart,
  Trash2,
  Plus,
  type LucideIcon,
} from "@/components/icons";
import { localizedPath } from "@/lib/member-navigation";
import { CtaIndicator } from "@/components/landing-v2/icons";
import type { Service } from "./ServiceCard";
import { BuildPackagesBuy } from "./BuildPackagesBuy";
import { BUILD_PACKAGES } from "@/lib/build-packages";
import { GLASS_PANEL } from "./glass";
import { MotifHeader } from "./ServiceCard";
import { CATEGORY_ICON } from "./category-icons";
import { DISCORD_INVITE_URL } from "@/lib/brand";
import {
  applicationService,
  CATEGORY_BLURBS,
  CATEGORY_LABELS,
  CATEGORY_ORDER,
  MAX_SERVICE_CART_ITEMS,
  storefrontMeta,
} from "@/lib/service-catalog";

const DISCORD_SERVICES_INVITE = DISCORD_INVITE_URL;
const SERVICE_CART_STORAGE_KEY = "fivemcoach-service-cart";

interface ProjectCartItem {
  slug: string;
  title: string;
  minimumMinor: number;
}

// Copy deck section 7 — Q5 answers the paid-then-ghosted objection with the
// ONE Ship It Guarantee (locked wording family, no money-back language).
const FAQ: { q: string; a: string }[] = [
  {
    q: "What exactly is included?",
    a: "The labor, configuration, development and deliverables listed on the service you pick. Agreed in writing before we start.",
  },
  {
    q: "Are paid third-party scripts included?",
    a: "No. You buy those directly from their creator, under the creator's license. We install and configure them when your service covers it.",
  },
  {
    q: "Who owns the work?",
    a: "You do, 100%. The server, its configuration, and any custom code we write for your project are yours at handoff, source included.",
  },
  {
    q: "What happens if the scope changes?",
    a: "Changes inside the agreed scope are included. New requests outside it are quoted before any work continues.",
  },
  {
    q: "What if it takes longer than the timeline?",
    a: "If a dependency or approved scope change affects timing, we document the change and the revised next step before continuing.",
  },
];

const HOW_IT_WORKS: { Icon: LucideIcon; title: string; body: string }[] = [
  { Icon: ShoppingBag, title: "Choose the outcome", body: "Compare a complete package or one focused service with its starting price visible." },
  { Icon: Handshake, title: "Agree the scope", body: "A FiveMCoach operator confirms access, deliverables, exclusions and timing in writing." },
  { Icon: PackageOpen, title: "Build and hand off", body: "We deliver the agreed work with documentation, ownership and a clear support window." },
];

interface TrustItem {
  Icon: LucideIcon;
  title: string;
  sub: string;
}
const TRUST_ITEMS: TrustItem[] = [
  {
    Icon: FileCheck,
    title: "Scope in writing",
    sub: "Deliverables and exclusions are agreed before work starts.",
  },
  {
    Icon: ReceiptText,
    title: "Price before purchase",
    sub: "Catalog work has a visible price; custom work is scoped first.",
  },
  { Icon: Code2, title: "Source at handoff", sub: "Custom code and agreed documentation are included." },
  { Icon: Shield, title: "Support boundary", sub: "The support window is stated with the scope." },
];

function ServiceScopePreview({ locale }: { locale: string }) {
  const launchPackage = BUILD_PACKAGES.find((item) => item.slug === "base") ?? BUILD_PACKAGES[0];

  return (
    <aside
      aria-label="Example FiveMCoach service scope"
      className={`${GLASS_PANEL} co-rise co-rise--d2 relative overflow-hidden p-3 sm:p-4`}
    >
      <div
        aria-hidden
        className="absolute inset-0 bg-[radial-gradient(circle_at_85%_5%,color-mix(in_oklab,var(--accent)_18%,transparent),transparent_42%)]"
      />
      <div className="relative overflow-hidden rounded-[14px] border border-[var(--border)] bg-[var(--surface)]">
        <div className="flex items-center justify-between gap-4 border-b border-[var(--border)] px-4 py-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-[color-mix(in_oklab,var(--accent)_13%,var(--surface))] text-accent">
              <ServerCog className="h-[18px] w-[18px]" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.09em] text-muted-foreground">Project scope</p>
              <p className="truncate text-[14px] font-semibold text-foreground">{launchPackage.name}</p>
            </div>
          </div>
          <span className="rounded-full border border-[color-mix(in_oklab,var(--accent)_35%,var(--border))] bg-[color-mix(in_oklab,var(--accent)_10%,var(--surface))] px-2.5 py-1 text-[10px] font-semibold text-accent">
            Ready to scope
          </span>
        </div>

        <div className="grid gap-2.5 p-4">
          {[
            ["01", "Choose the outcome", "A package or one clearly defined job"],
            ["02", "Confirm the boundary", "Access, exclusions, timing, and ownership"],
            ["03", "Build and hand off", "Acceptance checks, documentation, and support"],
          ].map(([step, title, detail], index) => (
            <div
              key={step}
              className={`grid grid-cols-[32px_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border px-3 py-3 ${
                index === 0
                  ? "border-[color-mix(in_oklab,var(--accent)_42%,var(--border))] bg-[color-mix(in_oklab,var(--accent)_7%,var(--surface))]"
                  : "border-[var(--border)] bg-[var(--card)]"
              }`}
            >
              <span className="font-mono text-[10px] text-muted-foreground">{step}</span>
              <span className="min-w-0">
                <strong className="block text-[13px] font-semibold text-foreground">{title}</strong>
                <span className="mt-0.5 block text-[11px] leading-snug text-muted-foreground">{detail}</span>
              </span>
              <CheckCircle2 className={`h-4 w-4 ${index === 0 ? "text-accent" : "text-muted-foreground/55"}`} aria-hidden />
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-3 border-t border-[var(--border)] bg-[color-mix(in_oklab,var(--accent)_3%,var(--card))] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            See how findings become a prioritized scope before you buy.
          </p>
          <Link
            href={localizedPath(locale, "/sample-audit")}
            className="inline-flex min-h-11 shrink-0 items-center rounded-full px-1 text-[12px] font-semibold text-foreground underline decoration-[color-mix(in_oklab,var(--accent)_45%,transparent)] underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Review a sample audit
          </Link>
        </div>
      </div>
    </aside>
  );
}

export default function ServicesPage({
  initialServices,
}: {
  initialServices?: Service[];
}) {
  const locale = useLocale();
  const services = qualificationServices(initialServices ?? []);
  const [selectedSlugs, setSelectedSlugs] = useState<string[]>([]);
  const [cartReady, setCartReady] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [cartMessage, setCartMessage] = useState("");
  const cartOptions = useMemo<ProjectCartItem[]>(() => [
    ...BUILD_PACKAGES.map((item) => ({
      slug: `server-build-${item.slug}`,
      title: item.name,
      minimumMinor: item.minors.EUR,
    })),
    ...services.map((service) => ({
      slug: service.slug,
      title: service.title,
      minimumMinor: applicationService(service.slug)?.minimumBudgetMinor ?? service.price,
    })),
  ], [services]);
  const cartOptionMap = useMemo(
    () => new Map(cartOptions.map((item) => [item.slug, item])),
    [cartOptions],
  );
  const selectedSet = useMemo(() => new Set(selectedSlugs), [selectedSlugs]);
  const cartItems = selectedSlugs
    .map((slug) => cartOptionMap.get(slug))
    .filter((item): item is ProjectCartItem => Boolean(item));
  const cartTotalMinor = cartItems.reduce((total, item) => total + item.minimumMinor, 0);
  const checkoutHref = localizedPath(
    locale,
    `/apply?services=${encodeURIComponent(selectedSlugs.join(","))}&source=services-cart`,
  );

  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(SERVICE_CART_STORAGE_KEY) ?? "[]");
      if (Array.isArray(stored)) {
        setSelectedSlugs(
          stored
            .filter((slug): slug is string => typeof slug === "string" && Boolean(applicationService(slug)))
            .slice(0, MAX_SERVICE_CART_ITEMS),
        );
      }
    } catch {
      setSelectedSlugs([]);
    }
    setCartReady(true);
  }, []);

  useEffect(() => {
    if (!cartReady) return;
    localStorage.setItem(SERVICE_CART_STORAGE_KEY, JSON.stringify(selectedSlugs));
  }, [cartReady, selectedSlugs]);

  function toggleService(slug: string) {
    setSelectedSlugs((current) => {
      const item = cartOptionMap.get(slug);
      if (current.includes(slug)) {
        setCartMessage(`${item?.title ?? "Service"} removed from your project.`);
        return current.filter((itemSlug) => itemSlug !== slug);
      }
      if (current.length >= MAX_SERVICE_CART_ITEMS) {
        setCartMessage(`Choose up to ${MAX_SERVICE_CART_ITEMS} services in one project.`);
        setCartOpen(true);
        return current;
      }
      setCartMessage(`${item?.title ?? "Service"} added to your project.`);
      return [...current, slug];
    });
  }

  return (
    <div className="relative min-h-screen bg-background">
      <div className="co-bg-grid co-bg-grid--page" aria-hidden />
      <div className="co-spotlight" aria-hidden />

      <main className={`relative mx-auto max-w-[1192px] px-6 py-6 sm:py-8 ${cartItems.length ? "pb-40 sm:pb-32" : ""}`}>
        {/* 1. Hero (copy deck: what the buyer gets + the four buying fears).
            2026-07-24 redesign: split layout — left-aligned copy column + a
            hero-sized blueprint scene panel (same authored art language as the
            card scenes; no photos/stock per the 2026-07-22 art lock). */}
        <header className="grid items-center gap-6 lg:grid-cols-[minmax(0,0.92fr)_minmax(420px,1.08fr)] lg:gap-9">
          <div className="text-center lg:text-left">
            <span className="co-eyebrow co-rise inline-block">
              <span className="co-dot" />
              The FiveM Coach store
            </span>
            <h1 className="co-rise co-rise--d1 mt-3 font-display text-[34px] font-bold leading-[1.08] tracking-[-0.02em] text-foreground sm:text-[44px] lg:text-[48px]">
              Build, fix, or grow your FiveM server.
            </h1>
            <p className="co-rise co-rise--d2 mx-auto mt-4 max-w-[580px] text-pretty text-[15.5px] leading-relaxed text-muted-foreground lg:mx-0">
              One team, visible catalog prices, agreed scope, and documented handoff. Pick a complete server package
              or a single job, and the FiveMCoach team ships it.
            </p>
            <div className="co-rise co-rise--d3 mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row lg:justify-start">
              <a href="#packages" className="co-cta inline-flex h-11 items-center justify-center gap-1.5 px-6 text-sm">
                See server packages
                <CtaIndicator />
              </a>
              <a
                href="#store"
                className="group inline-flex h-11 items-center justify-center gap-1.5 px-4 text-sm font-medium text-foreground/80 transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                Browse individual services
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                  aria-hidden
                />
              </a>
            </div>
            <p className="co-rise co-rise--d4 mt-4 text-[12.5px] text-muted-foreground">
              Not ready to choose? Start with the sample audit to see how scope is documented.
            </p>
          </div>
          <ServiceScopePreview locale={locale} />
        </header>

        {/* 2. Trust strip — real proof + scope promise + guarantee, fused to
            the hero as ONE glass strip (the 4-card grid read as a detached
            card zoo and left a dead band under the CTAs). */}
        <section aria-label="Why buyers trust us" className="co-rise co-rise--d4 mt-7 !py-0">
          <div
            className={`${GLASS_PANEL} grid grid-cols-1 divide-y divide-[var(--border)] lg:grid-cols-4 lg:divide-x lg:divide-y-0`}
          >
            {TRUST_ITEMS.map((t) => (
              <div key={t.title} className="flex items-center gap-3.5 px-5 py-4">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-[var(--border)] bg-[color-mix(in_oklab,var(--accent)_5%,var(--card))] text-accent">
                  <t.Icon className="h-4.5 w-4.5" aria-hidden />
                </span>
                <div className="min-w-0">
                  <div className="text-[15px] font-bold tracking-[-0.01em] text-foreground">
                    {t.title}
                  </div>
                  <div className="mt-0.5 text-[12.5px] text-muted-foreground">{t.sub}</div>
                </div>
              </div>
            ))}
          </div>
        </section>

        <nav aria-label="Browse service categories" className="mt-4 overflow-x-auto pb-1">
          <div className="flex min-w-max gap-2">
            {CATEGORY_ORDER.map((category) => {
              const Icon = CATEGORY_ICON[category];
              const count = services.filter((service) => storefrontMeta(service.slug)?.category === category).length;
              if (!count) return null;
              return (
                <a
                  key={category}
                  href={`#service-${category}`}
                  className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--card)] px-3.5 text-[12px] font-semibold text-foreground shadow-sm transition-colors hover:border-[var(--accent-line)] hover:bg-[var(--accent-ghost)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <Icon className="h-4 w-4 text-accent" aria-hidden />
                  {CATEGORY_LABELS[category]}
                  <span className="text-[10px] tabular-nums text-muted-foreground">{count}</span>
                </a>
              );
            })}
          </div>
        </nav>

        {/* 3. Done-for-you packages (anchor row) + guarantee strip */}
        <section id="packages" className="mt-7 scroll-mt-24 !py-0">
          <SectionHeading
            title="Choose how far we take your server"
            hint="From a clean working base to a custom launch scope. Deliverables, exclusions, timing, and support are agreed before work starts."
          />
          <div className="mt-5">
            <BuildPackagesBuy packages={BUILD_PACKAGES} selectedSlugs={selectedSet} onToggle={toggleService} />
          </div>
          <p className="mt-4 flex items-center justify-center gap-2 text-center text-[13px] text-muted-foreground">
            <Shield className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden />
            Delivery follows the written scope, acceptance checks, and support window shown before purchase.
          </p>
        </section>

        {/* 4. Individual services (display-group grids + variant pickers) */}
        <section id="store" className="mt-9 scroll-mt-24 !py-0">
          <SectionHeading
            title="Need one job done right?"
            hint="Choose the outcome, then qualify the scope before any payment is requested."
          />
          <div className="mt-5">
            <QualificationCatalog services={services} selectedSlugs={selectedSet} onToggle={toggleService} />
          </div>
        </section>

        {/* 5. Digital products band -> own catalog page */}
        <section aria-label="Digital products" className="mt-10 !py-0">
          <div className={`${GLASS_PANEL} flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center`}>
            <div className="flex items-start gap-3.5">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-[var(--border)] bg-[color-mix(in_oklab,var(--accent)_5%,var(--card))] text-accent">
                <BookOpen className="h-4.5 w-4.5" aria-hidden />
              </span>
              <div>
                <h2 className="font-display text-[17px] font-semibold text-foreground">Prefer to build it yourself?</h2>
                <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
                  Guides, templates and server-building resources for practical FiveM work.
                </p>
              </div>
            </div>
            <Link
              href={localizedPath(locale, "/services/digital")}
              className="co-cta inline-flex h-10 shrink-0 items-center justify-center gap-1.5 px-5 text-sm"
            >
              Browse digital products
              <CtaIndicator />
            </Link>
          </div>
        </section>

        {/* 6. How it works — visible, 3-stage delivery path */}
        <section aria-labelledby="services-process-title" className="mt-12 !py-0">
          <div className="mx-auto max-w-2xl text-center">
            <p className="co-eyebrow">A controlled delivery process</p>
            <h2 id="services-process-title" className="mt-2 font-display text-[clamp(1.6rem,3vw,2.25rem)] font-semibold tracking-[-0.035em] text-foreground">
              From request to handoff, without hidden steps.
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-[14px] leading-relaxed text-muted-foreground">
              Every service follows the same path so you know who is responsible, what is included, and when payment is appropriate.
            </p>
          </div>
          <div className="relative mt-7 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div aria-hidden className="absolute left-[16.66%] right-[16.66%] top-8 hidden h-px bg-[var(--accent-line)] sm:block" />
            {HOW_IT_WORKS.map((s) => (
              <article
                key={s.title}
                className="relative rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-[var(--shadow-subtle)]"
              >
                <span className="relative grid h-12 w-12 place-items-center rounded-xl border border-[var(--accent-line)] bg-[var(--accent-ghost)] text-accent shadow-sm">
                  <s.Icon className="h-5 w-5" weight="duotone" aria-hidden />
                </span>
                <h3 className="mt-5 font-display text-[16px] font-semibold tracking-[-0.01em] text-foreground">{s.title}</h3>
                <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">{s.body}</p>
              </article>
            ))}
          </div>
          <p className="mt-4 flex items-center justify-center gap-2 text-center text-[12px] font-medium text-muted-foreground">
            <FileCheck className="h-4 w-4 text-accent" aria-hidden />
            No service moves to payment until its scope is clear.
          </p>
        </section>

        {/* 7. FAQ — objections answered, guarantee converted from badge to answer */}
        <section aria-label="Frequently asked questions" className="mt-10 !py-0">
          <h2 className="text-center font-display text-xl font-semibold text-foreground">Clear scope. No surprises.</h2>
          <div className="mx-auto mt-5 max-w-2xl divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] bg-[color-mix(in_oklab,var(--surface)_45%,transparent)]">
            {FAQ.map((f) => (
              <details key={f.q} className="group px-5 py-3.5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[14px] font-semibold text-foreground">
                  {f.q}
                  <span className="text-muted-foreground transition-transform duration-200 group-open:rotate-180" aria-hidden>⌄</span>
                </summary>
                <p className="mt-2.5 text-[13px] leading-relaxed text-muted-foreground">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* 8. Final CTA — transitional path for the undecided */}
        <section aria-label="Not sure what you need" className="mt-12 !py-0 text-center">
          <h2 className="font-display text-xl font-semibold text-foreground">Not sure what your server needs?</h2>
          <p className="mx-auto mt-2 max-w-xl text-[14px] leading-relaxed text-muted-foreground">
            Tell us what you&apos;re building. We&apos;ll point you to the right service and agree the
            scope before you pay anything.
          </p>
          <div className="mt-5 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link href={localizedPath(locale, "/apply?source=services")} className="co-cta inline-flex h-11 items-center justify-center gap-1.5 px-6 text-sm">
              Start an application
              <CtaIndicator />
            </Link>
            <a
              href={DISCORD_SERVICES_INVITE}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 items-center justify-center gap-1 rounded-[var(--r-ctl)] border border-[var(--border-strong)] px-6 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Ask in Discord
            </a>
          </div>
        </section>

        <p className="mx-auto mt-10 max-w-2xl border-t border-[var(--border)] pt-6 text-center text-[13px] text-muted-foreground">
          Every direct service starts with a written scope. Approved work receives its payment step after qualification.
        </p>
      </main>

      {cartItems.length ? (
        <ProjectCart
          items={cartItems}
          totalMinor={cartTotalMinor}
          open={cartOpen}
          message={cartMessage}
          checkoutHref={checkoutHref}
          onOpenChange={setCartOpen}
          onRemove={toggleService}
          onClear={() => {
            setSelectedSlugs([]);
            setCartOpen(false);
            setCartMessage("Project cart cleared.");
          }}
        />
      ) : (
        <span className="sr-only" aria-live="polite">{cartMessage}</span>
      )}
    </div>
  );
}

function ProjectCart({
  items,
  totalMinor,
  open,
  message,
  checkoutHref,
  onOpenChange,
  onRemove,
  onClear,
}: {
  items: ProjectCartItem[];
  totalMinor: number;
  open: boolean;
  message: string;
  checkoutHref: string;
  onOpenChange: (open: boolean) => void;
  onRemove: (slug: string) => void;
  onClear: () => void;
}) {
  const estimate = (totalMinor / 100).toLocaleString("en", { minimumFractionDigits: totalMinor % 100 ? 2 : 0 });

  return (
    <aside className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-3xl rounded-2xl border border-[var(--border-strong)] bg-[color-mix(in_oklab,var(--card)_94%,transparent)] p-3 shadow-xl backdrop-blur-xl sm:bottom-5 sm:p-4" aria-label="Project cart">
      <span className="sr-only" aria-live="polite">{message}</span>
      {open ? (
        <div className="mb-3 max-h-[42vh] overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="font-display text-[15px] font-semibold text-foreground">Your project scope</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">Combine related work into one reviewed request.</p>
            </div>
            <button type="button" onClick={onClear} className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-[12px] font-semibold text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
              <Trash2 className="h-4 w-4" aria-hidden />
              Clear
            </button>
          </div>
          <ul className="mt-3 divide-y divide-[var(--border)]">
            {items.map((item) => (
              <li key={item.slug} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold text-foreground">{item.title}</p>
                  <p className="text-[11px] text-muted-foreground">From €{(item.minimumMinor / 100).toLocaleString("en", { minimumFractionDigits: item.minimumMinor % 100 ? 2 : 0 })}</p>
                </div>
                <button type="button" onClick={() => onRemove(item.slug)} aria-label={`Remove ${item.title}`} className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-[var(--border)] text-muted-foreground hover:border-[var(--border-strong)] hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                  <Trash2 className="h-4 w-4" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <button type="button" onClick={() => onOpenChange(!open)} aria-expanded={open} className="flex min-h-11 flex-1 items-center gap-3 rounded-xl px-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
          <span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[var(--accent-ghost)] text-accent">
            <ShoppingCart className="h-5 w-5" aria-hidden />
            <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-[10px] font-bold text-accent-foreground">{items.length}</span>
          </span>
          <span className="min-w-0">
            <strong className="block text-[14px] font-semibold text-foreground">Project cart · From €{estimate}</strong>
            <span className="block truncate text-[11px] text-muted-foreground">Estimate only · Scope confirmed before payment</span>
          </span>
        </button>
        <Link href={checkoutHref} className="co-cta inline-flex min-h-11 shrink-0 items-center justify-center gap-2 px-5 text-[13px]">
          Review &amp; checkout
          <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>
    </aside>
  );
}

function SectionHeading({ title, hint }: { title: string; hint: string }) {
  return (
    <div className="grid gap-1 border-b border-[var(--border)] pb-3 sm:grid-cols-[minmax(0,0.7fr)_minmax(320px,1.3fr)] sm:items-end sm:gap-6">
      <h2 className="font-display text-[17px] font-semibold tracking-[-0.01em] text-foreground">{title}</h2>
      <span className="text-[13px] leading-relaxed text-muted-foreground sm:text-right">{hint}</span>
    </div>
  );
}

function qualificationServices(services: Service[]): Service[] {
  return services.filter((service) => storefrontMeta(service.slug)?.cta === "apply");
}

function QualificationCatalog({
  services,
  selectedSlugs,
  onToggle,
}: {
  services: Service[];
  selectedSlugs: ReadonlySet<string>;
  onToggle: (slug: string) => void;
}) {
  return (
    <div className="space-y-7">
      {CATEGORY_ORDER.map((category) => {
        const categoryServices = services.filter((service) => storefrontMeta(service.slug)?.category === category);
        if (categoryServices.length === 0) return null;
        const Icon = CATEGORY_ICON[category];
        const startingMinor = Math.min(...categoryServices.map((service) => applicationService(service.slug)?.minimumBudgetMinor ?? service.price));
        const startingPrice = (startingMinor / 100).toLocaleString("en", { minimumFractionDigits: startingMinor % 100 ? 2 : 0 });
        return (
          <section key={category} id={`service-${category}`} className="grid scroll-mt-28 gap-4 !py-0 lg:grid-cols-[260px_minmax(0,1fr)]">
            <div className={`${GLASS_PANEL} relative overflow-hidden p-5 lg:sticky lg:top-24 lg:self-start`}>
              <div aria-hidden className="absolute inset-0 bg-[radial-gradient(circle_at_10%_0%,color-mix(in_oklab,var(--accent)_13%,transparent),transparent_48%)]" />
              <div className="relative">
                <span className="grid h-11 w-11 place-items-center rounded-xl border border-[var(--accent-line)] bg-[var(--accent-ghost)] text-accent">
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                <p className="mt-5 font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-accent">Service department</p>
                <h3 className="mt-2 font-display text-[22px] font-semibold tracking-[-0.03em] text-foreground">{CATEGORY_LABELS[category]}</h3>
                <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">{CATEGORY_BLURBS[category]}</p>
                <div className="mt-5 flex items-end justify-between gap-4 border-t border-[var(--border)] pt-4">
                  <span className="text-[11px] text-muted-foreground">{categoryServices.length} {categoryServices.length === 1 ? "service" : "services"}</span>
                  <span className="text-right font-display text-[14px] font-semibold text-foreground">From €{startingPrice}</span>
                </div>
              </div>
            </div>
            <div className="grid auto-rows-fr grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {categoryServices.map((service) => (
                <QualificationServiceCard
                  key={service.slug}
                  service={service}
                  selected={selectedSlugs.has(service.slug)}
                  onToggle={onToggle}
                />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function QualificationServiceCard({
  service,
  selected,
  onToggle,
}: {
  service: Service;
  selected: boolean;
  onToggle: (slug: string) => void;
}) {
  const meta = storefrontMeta(service.slug);
  const minimumMinor = applicationService(service.slug)?.minimumBudgetMinor ?? service.price;
  const amount = (minimumMinor / 100).toLocaleString("en", { minimumFractionDigits: minimumMinor % 100 ? 2 : 0 });
  const price = meta?.priceMode === "monthly" ? `From €${amount}/month` : meta?.priceMode === "from" ? `From €${amount}` : `€${amount}`;

  return (
    <article className={`${GLASS_PANEL} relative flex min-h-full flex-col overflow-hidden p-0`}>
      <MotifHeader sceneKey={service.slug} />
      <div className="flex flex-1 flex-col p-4">
        <h4 className="font-display text-[16px] font-semibold leading-snug text-foreground">{service.title}</h4>
        <p className="mt-1.5 line-clamp-3 flex-1 text-[12.5px] leading-relaxed text-muted-foreground">{service.outcomePromise}</p>
        <p className="mt-3 font-display text-lg font-bold text-foreground">{price}</p>
        <button
          type="button"
          onClick={() => onToggle(service.slug)}
          aria-pressed={selected}
          className={`mt-3 inline-flex h-10 items-center justify-center gap-1.5 rounded-full border px-4 text-[13px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
            selected
              ? "border-accent bg-[var(--accent-ghost)] text-accent"
              : "border-[var(--border-strong)] bg-[var(--card)] text-foreground hover:border-accent"
          }`}
        >
          {selected ? <Check className="h-4 w-4" aria-hidden /> : <Plus className="h-4 w-4" aria-hidden />}
          {selected ? "Added to project" : "Add to project"}
        </button>
      </div>
    </article>
  );
}
