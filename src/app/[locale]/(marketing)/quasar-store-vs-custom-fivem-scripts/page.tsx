import type { Metadata } from "next";
import Link from "next/link";
import { breadcrumbJsonLd, DEFAULT_OG_IMAGE, defaultOgImages, localeUrl, normalizeLocale, pageAlternates, SITE_URL } from "@/lib/seo-meta";

// Keyword answer page: "quasar store vs custom fivem scripts" /
// "premade vs custom fivem scripts" (bottom-funnel comparison, empty SERP).
export const dynamic = "force-static";
export const revalidate = 3600;

type Props = { params: Promise<{ locale: string }> };

const ROWS = [
  { label: "Cost", premade: "Lower, fixed per script", custom: "Higher, scales with hours" },
  { label: "Time to live", premade: "Days", custom: "Weeks to months" },
  { label: "Updates", premade: "Free, maintained", custom: "You pay for each change" },
  { label: "Support + docs", premade: "Included", custom: "Depends on the developer" },
  { label: "Uniqueness", premade: "Shared with other servers", custom: "Totally yours" },
  { label: "Best for", premade: "Your core systems", custom: "Your signature feature" },
];

const FAQ = [
  { q: "Are premade FiveM scripts better than custom ones?", a: "For most servers, yes. Premade scripts like those on Quasar Store are tested across thousands of servers, ship with docs and support, and update for free, so you launch in days. Custom scripts only make sense when you need something nothing on the market offers." },
  { q: "When should I commission a custom FiveM script?", a: "Commission custom work only for a signature mechanic that no premade script covers and that defines your server. Use a premade core for everything else (inventory, jobs, phone, dispatch) so you do not pay to rebuild solved problems." },
  { q: "What do most successful RP servers run?", a: "Most successful roleplay servers run a premade core stack and commission custom work only for one or two unique features. This hybrid keeps the server stable and affordable while still feeling original." },
];

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = normalizeLocale((await params).locale);
  return {
    title: "Quasar Store Scripts vs Custom FiveM Scripts: Which to Buy?",
    description:
      "Premade Quasar Store scripts vs custom FiveM development: cost, time, updates, and uniqueness compared. When premade wins, when custom wins, and the hybrid most top RP servers use.",
    alternates: pageAlternates(locale, "/quasar-store-vs-custom-fivem-scripts"),
    openGraph: { type: "website", url: localeUrl(locale, "/quasar-store-vs-custom-fivem-scripts"), title: "Quasar Store Scripts vs Custom FiveM Scripts", images: defaultOgImages("Quasar Store Scripts vs Custom FiveM Scripts") },
    twitter: { card: "summary_large_image", images: [DEFAULT_OG_IMAGE] },
  };
}

export default async function QuasarVsCustomPage({ params }: Props) {
  const locale = normalizeLocale((await params).locale);
  const faqLd = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) };
  const breadcrumb = breadcrumbJsonLd(locale, [{ name: "Home", path: "/" }, { name: "Quasar Store vs custom scripts", path: "/quasar-store-vs-custom-fivem-scripts" }]);

  return (
    <main id="main-content" className="mx-auto max-w-3xl px-6 py-16 sm:py-24">
      {[faqLd, breadcrumb].map((s, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(s) }} />
      ))}

      <h1 className="text-3xl font-bold sm:text-4xl">Quasar Store scripts vs custom FiveM scripts: which should you buy?</h1>
      <p className="mt-6 rounded-xl border border-border bg-secondary p-4 text-[15px] leading-relaxed text-foreground/90 sm:p-5">
        <span className="font-semibold">Short answer:</span> Premade Quasar Store scripts are the faster,
        cheaper choice for most servers, while fully custom scripts make sense only when you need a
        mechanic nothing on the market offers. Quasar scripts are tested across 2,000 servers, ship with
        documentation and support, and update for free, so you launch in days instead of months. Custom
        development costs more and takes longer but gives total control. Most successful RP servers run a
        premade core and commission custom work only for their signature feature.
      </p>

      <h2 className="mt-12 text-xl font-bold">Premade vs custom, compared</h2>
      <div className="mt-4 overflow-hidden rounded-xl border border-border">
        <div className="grid grid-cols-[1.1fr_1fr_1fr] bg-secondary text-[12px] font-semibold uppercase tracking-wide text-foreground/60">
          <div className="p-3" /><div className="p-3 border-l border-border text-accent">Premade (Quasar)</div><div className="p-3 border-l border-border">Custom</div>
        </div>
        {ROWS.map((r) => (
          <div key={r.label} className="grid grid-cols-[1.1fr_1fr_1fr] border-t border-border text-[13px]">
            <div className="p-3 font-medium">{r.label}</div>
            <div className="p-3 border-l border-border text-foreground/90">{r.premade}</div>
            <div className="p-3 border-l border-border text-foreground/75">{r.custom}</div>
          </div>
        ))}
      </div>

      <h2 className="mt-12 text-xl font-bold">When premade wins</h2>
      <p className="mt-3 text-[14px] leading-relaxed text-foreground/90">
        For your core systems (inventory, jobs, phone, dispatch, economy), premade is almost always right.
        These are solved problems. Paying to rebuild them custom is slower, more expensive, and riskier than
        installing a tested stack. Browse the{" "}
        <Link href={localeUrl(locale, "/services")} className="text-accent hover:underline">Quasar Store catalog</Link>{" "}
        or the{" "}
        <Link href={localeUrl(locale, "/learn/best-fivem-scripts-stack")} className="text-accent hover:underline">recommended stack</Link>.
        Wondering where the official in-client storefront fits? See{" "}
        <Link href={localeUrl(locale, "/compare/cfx-marketplace")} className="text-accent hover:underline">how the Cfx Marketplace compares</Link>.
      </p>

      <h2 className="mt-12 text-xl font-bold">When custom wins</h2>
      <p className="mt-3 text-[14px] leading-relaxed text-foreground/90">
        Commission custom only for the one feature that makes your server yours. If you need that,
        see our{" "}
        <Link href={localeUrl(locale, "/custom-fivem-scripts")} className="text-accent hover:underline">fixed-price custom script builds</Link>{" "}
        or learn how to{" "}
        <Link href={localeUrl(locale, "/hire-fivem-developer")} className="text-accent hover:underline">hire a vetted FiveM developer</Link>{" "}
        and scope it in milestones so you are not left with broken code.
      </p>

      <h2 className="mt-12 text-xl font-bold">Frequently asked</h2>
      <div className="mt-4 space-y-4">
        {FAQ.map((f) => (
          <div key={f.q}><h3 className="text-[15px] font-semibold">{f.q}</h3><p className="mt-1 text-[14px] leading-relaxed text-foreground/85">{f.a}</p></div>
        ))}
      </div>
    </main>
  );
}

