"use client";

// Unified storefront page — 2026-07-20 REDESIGN (owner spec + founder-playbook
// copy deck: docs/plans/SERVICES-STOREFRONT-REDESIGN-PLAN.md +
// SERVICES-STOREFRONT-COPY-DECK.md). Structure:
//   1. hero (deck copy, packages primary CTA + services secondary)
//   2. trust bar (4 items: real proof + scope + guarantee)
//   3. Done-for-you packages (glass 3-card grid + guarantee strip)
//   4. individual services (display-group grids, variant pickers, retainers)
//   5. digital products band -> /services/digital
//   6. how it works (visible 3 steps)
//   7. FAQ "Clear scope. No surprises." (5 items, guarantee objection answered)
//   8. final CTA (scope call + Discord)
//   9. memberships strip (locked KEEP, repositioned below final CTA)
// /build-my-fivem-server, /build and /store still 301 here via src/proxy.ts.

import { useEffect, useState } from "react";
import { useLocale } from "next-intl";
import Link from "next/link";
import { Zap, Star, Shield, FileCheck, CalendarClock, BookOpen, ArrowRight, type LucideIcon } from "lucide-react";
import { localizedPath } from "@/lib/member-navigation";
import { LoadingState } from "@/components/ui/LoadingState";
import { NumberTicker } from "@/components/ui/number-ticker";
import { useToast } from "@/components/ui/Toast";
import { CtaIndicator } from "@/components/landing-v2/icons";
import { CalBookButton } from "@/components/CalEmbed";
import { useCart } from "@/lib/cart-store";
import { StoreMemberships } from "@/app/[locale]/(marketing)/store/StoreMemberships";
import type { Service } from "./ServiceCard";
import type { ShelfProduct } from "./ProductShelfCard";
import { ServiceStore } from "./ServiceStore";
import { BuildPackagesBuy } from "./BuildPackagesBuy";
import { BUILD_PACKAGES } from "@/lib/build-packages";
import { heroScene } from "./service-scenes";
import { GLASS_PANEL } from "./glass";
import { DISCORD_INVITE_URL } from "@/lib/brand";

const DISCORD_SERVICES_INVITE = DISCORD_INVITE_URL;

interface ServicesResponse {
  gated: boolean;
  reason?: string;
  selectedPath?: string | null;
  services?: Service[];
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
    a: "That's on us, not you. The Ship It Guarantee: we keep working with you until it's delivered and live.",
  },
];

const HOW_IT_WORKS: { n: number; title: string; body: string }[] = [
  { n: 1, title: "Pick the job", body: "Package or single service. Price and delivery are listed before you pay." },
  { n: 2, title: "We confirm the scope", body: "Kickoff in a private ticket. Access, assets and exact work agreed before anything starts." },
  { n: 3, title: "We build, you own it", body: "Delivered with documentation, your support window, and full ownership of custom work." },
];

// Real, defensible proof only (B18 precedent). Deck slot 3 sharpens the scope
// promise; slot 4 promotes the strongest risk-reversal we own. `stat` items
// render an aria-hidden NumberTicker count-up; `title` is ALWAYS the canonical
// text (visible for plain items, sr-only next to the ticker for stat items).
interface TrustItem {
  Icon: LucideIcon;
  title: string;
  sub: string;
  stat?: { value: number; decimals?: number; suffix: string; rest?: string };
}
const TRUST_ITEMS: TrustItem[] = [
  {
    Icon: Zap,
    title: "60,000+ scripts sold",
    sub: "Built by the team behind Quasar Store.",
    stat: { value: 60000, suffix: "+", rest: "scripts sold" },
  },
  {
    Icon: Star,
    title: "4.9 / 5",
    sub: "From verified Quasar Store reviews.",
    stat: { value: 4.9, decimals: 1, suffix: " / 5" },
  },
  { Icon: FileCheck, title: "Scope in writing", sub: "You know exactly what you get before you pay." },
  { Icon: Shield, title: "Ship It Guarantee", sub: "Not money-back. We work until it's live." },
];

export default function ServicesPage({
  initialServices,
  initialProducts,
}: {
  initialServices?: Service[];
  /** Digital catalog rows — cart-resolution seed only, rendered on /services/digital. */
  initialProducts?: ShelfProduct[];
}) {
  const locale = useLocale();
  const { toast } = useToast();
  const { setMembership } = useCart();
  const [data, setData] = useState<ServicesResponse | null>(
    initialServices && initialServices.length > 0 ? { gated: true, services: initialServices } : null,
  );
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/services")
      .then((r) => r.json())
      .then((d: ServicesResponse) => setData(d))
      .catch(() => setData((prev) => (prev?.services?.length ? prev : { gated: true, reason: "error" })))
      .finally(() => setLoading(false));
  }, []);

  if (loading && !data) {
    return (
      <div className="checkout-brand relative min-h-screen bg-background">
        <div className="co-bg-grid co-bg-grid--page" aria-hidden />
        <div className="co-spotlight" aria-hidden />
        <main className="relative mx-auto max-w-[1192px] px-6 py-16">
          <LoadingState size="page" label="Loading catalog..." />
        </main>
      </div>
    );
  }

  if (!data || (!data.services && data.gated)) {
    return <GatedView reason={data?.reason} locale={locale} />;
  }

  return (
    <div className="checkout-brand relative min-h-screen bg-background">
      <div className="co-bg-grid co-bg-grid--page" aria-hidden />
      <div className="co-spotlight" aria-hidden />

      <main className="relative mx-auto max-w-[1192px] px-6 py-10 sm:py-14">
        {/* 1. Hero (copy deck: what the buyer gets + the four buying fears).
            2026-07-24 redesign: split layout — left-aligned copy column + a
            hero-sized blueprint scene panel (same authored art language as the
            card scenes; no photos/stock per the 2026-07-22 art lock). */}
        <header className="grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)] lg:gap-12">
          {/* FAQPage JSON-LD from the same FAQ const the page renders — single
              source, cannot drift. Client components still SSR, so crawlers see
              this script in the initial HTML. */}
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify({
                "@context": "https://schema.org",
                "@type": "FAQPage",
                mainEntity: FAQ.map((f) => ({
                  "@type": "Question",
                  name: f.q,
                  acceptedAnswer: { "@type": "Answer", text: f.a },
                })),
              }),
            }}
          />
          <div className="text-center lg:text-left">
            <span className="co-eyebrow co-rise inline-block">
              <span className="co-dot" />
              The FiveM Coach store
            </span>
            <h1 className="co-rise co-rise--d1 mt-3 font-display text-[34px] font-bold leading-[1.08] tracking-[-0.02em] text-foreground sm:text-[44px] lg:text-[48px]">
              Build, fix, or grow your FiveM server.
            </h1>
            <p className="co-rise co-rise--d2 mx-auto mt-4 max-w-xl text-pretty text-[15.5px] leading-relaxed text-muted-foreground lg:mx-0">
              One team, fixed prices, agreed scope, real deadlines. Pick a complete server package
              or a single job, and the Quasar team ships it.
            </p>
            <div className="co-rise co-rise--d3 mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row lg:justify-start">
              <a href="#packages" className="co-cta inline-flex h-11 items-center justify-center gap-1.5 px-6 text-sm">
                See server packages
                <CtaIndicator />
              </a>
              <a
                href="#store"
                className="group inline-flex h-11 items-center justify-center gap-1.5 px-4 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                Browse individual services
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                  aria-hidden
                />
              </a>
            </div>
          </div>
          {/* Decorative blueprint panel — slice-cropped at every height. */}
          <div
            aria-hidden
            className={`${GLASS_PANEL} co-rise co-rise--d2 relative h-[200px] overflow-hidden sm:h-[260px] lg:h-[340px] [&_svg]:block [&_svg]:h-full [&_svg]:w-full`}
            dangerouslySetInnerHTML={{ __html: heroScene() }}
          />
        </header>

        {/* 2. Trust strip — real proof + scope promise + guarantee, fused to
            the hero as ONE glass strip (the 4-card grid read as a detached
            card zoo and left a dead band under the CTAs). */}
        <section aria-label="Why buyers trust us" className="co-rise co-rise--d4 mt-8">
          <div
            className={`${GLASS_PANEL} grid grid-cols-1 divide-y divide-[var(--border)] lg:grid-cols-4 lg:divide-x lg:divide-y-0`}
          >
            {TRUST_ITEMS.map((t) => (
              <div key={t.title} className="flex items-center gap-3.5 px-5 py-4">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-[var(--border)] bg-[var(--surface-2)] text-accent">
                  <t.Icon className="h-4.5 w-4.5" aria-hidden />
                </span>
                <div className="min-w-0">
                  {/* Canonical stat text stays real HTML (sr-only): crawlers,
                      find-in-page and screen readers read "60,000+ scripts
                      sold", never the ticker's mid-animation frame. The ticker
                      is a decorative visual duplicate. */}
                  <div className="text-[15px] font-bold tracking-[-0.01em] text-foreground">
                    {t.stat ? (
                      <>
                        <span className="sr-only">{t.title}</span>
                        <span aria-hidden className="select-none">
                          <NumberTicker
                            value={t.stat.value}
                            decimalPlaces={t.stat.decimals ?? 0}
                            className="tracking-[-0.01em]"
                          />
                          {t.stat.suffix}
                          {t.stat.rest ? ` ${t.stat.rest}` : null}
                        </span>
                      </>
                    ) : (
                      t.title
                    )}
                  </div>
                  <div className="mt-0.5 text-[12.5px] text-muted-foreground">{t.sub}</div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 3. Done-for-you packages (anchor row) + guarantee strip */}
        <section id="packages" className="mt-12 scroll-mt-24">
          <SectionHeading
            title="Choose how far we take your server"
            hint="From a clean working base to a fully custom launch. One payment, one agreed scope, our team until it's live."
          />
          <div className="mt-5">
            <BuildPackagesBuy packages={BUILD_PACKAGES} />
          </div>
          <p className="mt-4 flex items-center justify-center gap-2 text-center text-[13px] text-muted-foreground">
            <Shield className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden />
            Ship It Guarantee: we keep working with you until your server is live. No revision counting.
          </p>
        </section>

        {/* 4. Individual services (display-group grids + variant pickers) */}
        <section id="store" className="mt-14 scroll-mt-24">
          <SectionHeading
            title="Need one job done right?"
            hint="Fixed outcome, fixed price, listed delivery time. Buy it, a private ticket opens, the team gets to work."
          />
          <div className="mt-5">
            <ServiceStore initialServices={initialServices} initialProducts={initialProducts} />
          </div>
          <p className="mt-4 text-center text-[13px] text-muted-foreground">
            Need a dedicated developer rather than a single job?{" "}
            <Link href={localizedPath(locale, "/hire-fivem-developer")} className="font-medium text-foreground hover:underline">
              Hire a FiveM developer
            </Link>
          </p>
        </section>

        {/* 5. Digital products band -> own catalog page */}
        <section aria-label="Digital products" className="mt-14">
          <div className={`${GLASS_PANEL} flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center`}>
            <div className="flex items-start gap-3.5">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-[var(--border)] bg-[var(--surface-2)] text-accent">
                <BookOpen className="h-4.5 w-4.5" aria-hidden />
              </span>
              <div>
                <h2 className="font-display text-[17px] font-semibold text-foreground">Prefer to build it yourself?</h2>
                <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
                  Guides, templates and server-building resources from the team behind 60,000+ scripts.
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

        {/* 6. How it works — visible, 3 steps */}
        <section aria-label="How it works" className="mt-14">
          <h2 className="text-center font-display text-xl font-semibold text-foreground">How it works</h2>
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
            {HOW_IT_WORKS.map((s) => (
              <div
                key={s.n}
                className="rounded-2xl border border-[var(--border)] bg-[color-mix(in_oklab,var(--surface)_45%,transparent)] p-5"
              >
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-accent text-[13px] font-semibold text-accent-foreground">
                  {s.n}
                </span>
                <h3 className="mt-3 text-[14.5px] font-semibold text-foreground">{s.title}</h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">{s.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 7. FAQ — objections answered, guarantee converted from badge to answer */}
        <section aria-label="Frequently asked questions" className="mt-14">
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
        <section aria-label="Not sure what you need" className="mt-14 text-center">
          <h2 className="font-display text-xl font-semibold text-foreground">Not sure what your server needs?</h2>
          <p className="mx-auto mt-2 max-w-xl text-[14px] leading-relaxed text-muted-foreground">
            Tell us what you&apos;re building. We&apos;ll point you to the right service and agree the
            scope before you pay anything.
          </p>
          <div className="mt-5 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <CalBookButton
              className="co-cta inline-flex h-11 items-center justify-center gap-1.5 px-6 text-sm"
              config={{ notes: "Scope call: help me choose a service" }}
            >
              <CalendarClock className="h-4 w-4" />
              Book a scope call
            </CalBookButton>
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

        {/* 9. Memberships — locked KEEP (2026-07-20 Q2), repositioned below the
            final CTA. Basket-aware: higher membership replaces lower; a lower
            selection is a silent no-op with a subtle notice. */}
        <section id="memberships" className="mt-16 scroll-mt-24">
          <StoreMemberships
            locale={locale}
            userPath={data?.selectedPath ?? null}
            onAddToBasket={(tierSlug, billing) => {
              const { applied } = setMembership({ kind: "membership", tierSlug, billing });
              if (!applied) toast("Your basket already has a higher membership.", "info");
            }}
          />
        </section>

        <p className="mx-auto mt-12 max-w-2xl border-t border-[var(--border)] pt-6 text-center text-[13px] text-muted-foreground">
          Fixed-price services check out now. Hourly and monthly work starts with a call, scoped in writing before anything is charged.
        </p>
      </main>
    </div>
  );
}

function SectionHeading({ title, hint }: { title: string; hint: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-[var(--border)] pb-2.5">
      <h2 className="font-display text-[17px] font-semibold tracking-[-0.01em] text-foreground">{title}</h2>
      <span className="text-[13px] text-muted-foreground">{hint}</span>
    </div>
  );
}

function GatedView({ reason, locale }: { reason?: string; locale: string }) {
  const isAnon = reason === "signed_out";
  return (
    <div className="checkout-brand relative min-h-screen bg-background">
      <div className="co-bg-grid co-bg-grid--page" aria-hidden />
      <div className="co-spotlight" aria-hidden />
      <main className="relative mx-auto max-w-2xl px-6 py-20 text-center">
        <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
          The catalog is temporarily unavailable.
        </h1>
        <p className="mx-auto mt-3 max-w-lg text-base text-muted-foreground">
          It failed to load. Refresh, or try again in a moment.
        </p>
        <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link
            href={isAnon ? localizedPath(locale, "/login") : localizedPath(locale, "/services")}
            className="co-cta inline-flex items-center gap-1.5 px-6 py-2.5 text-sm"
          >
            {isAnon ? "Sign in" : "Reload the catalog"}
            <CtaIndicator />
          </Link>
        </div>
      </main>
    </div>
  );
}

