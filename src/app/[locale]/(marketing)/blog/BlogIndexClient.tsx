"use client";

import { Suspense, useMemo, type CSSProperties } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { categoryHue } from "./category-hue";
import { localePathPrefix } from "@/i18n/config";

// Category tabs + unified article grid (design: Blog OS public-home, spec 2.5
// + 2.6: chromeless post cards with cover zoom, category color dot, 2-line
// excerpt clamp, byline avatar chip). Client-side filtering so the index stays
// force-static with one canonical URL; the active tab syncs to ?category= so
// filtered states are linkable.

export interface IndexCard {
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  // null = unknown (Opinly list posts ship no body to estimate from); the
  // "min read" chip is simply omitted.
  readingTime: number | null;
  date: string | null; // ISO
  author: string;
  heroImage: string | null;
}

function fmtDate(iso: string | null): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .map((w) => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

interface GridProps {
  cards: IndexCard[];
  locale: string;
}

interface GridSectionProps extends GridProps {
  cat: string;
  onCat: (next: string) => void;
}

function GridSection({ cards, locale, cat, onCat }: GridSectionProps) {
  const categories = useMemo(
    () => Array.from(new Set(cards.map((c) => c.category).filter(Boolean))),
    [cards],
  );
  const active = categories.includes(cat) ? cat : "all";
  const list = active === "all" ? cards : cards.filter((c) => c.category === active);

  return (
    <section className="pub-wrap">
      <div className="mb-7 flex flex-wrap items-center gap-3">
        <h2 className="trend-head" style={{ margin: 0, marginRight: "auto" }}>
          Latest guides
        </h2>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="cat-tab" data-active={String(active === "all")} onClick={() => onCat("all")}>
            All
          </button>
          {categories.map((c) => (
            <button key={c} type="button" className="cat-tab" data-active={String(active === c)} onClick={() => onCat(c)}>
              {c}
            </button>
          ))}
        </div>
      </div>

      <div className="post-grid">
        {list.map((c) => (
          <Link key={c.slug} href={`${localePathPrefix(locale)}/blog/${c.slug}`} className="post-card" style={{ "--cat-h": categoryHue(c.category) } as CSSProperties}>
            <div className="cover-zoom">
              {c.heroImage ? (
                // eslint-disable-next-line @next/next/no-img-element -- remote/admin URLs, plain img with explicit dims
                <img
                  src={c.heroImage}
                  alt={c.title}
                  width={640}
                  height={400}
                  loading="lazy"
                  decoding="async"
                />
              ) : (
                <div className="cover-ph" aria-hidden="true">
                  <span>{c.category}</span>
                </div>
              )}
            </div>
            <div className="meta">
              <span className="cat" style={{ "--cat-h": categoryHue(c.category) } as CSSProperties}>
                <span className="dot" aria-hidden="true" />
                {c.category}
              </span>
              {c.readingTime !== null && (
                <>
                  <span>·</span>
                  <span>{c.readingTime} min read</span>
                </>
              )}
            </div>
            <h3>{c.title}</h3>
            <p className="ex">{c.excerpt}</p>
            <div className="meta" style={{ marginTop: "auto", paddingTop: 2 }}>
              <span className="author-chip">
                <span className="av" aria-hidden="true">
                  {initials(c.author)}
                </span>
                <span className="nm">{c.author}</span>
              </span>
              {c.date && (
                <>
                  <span>·</span>
                  <span>{fmtDate(c.date)}</span>
                </>
              )}
            </div>
          </Link>
        ))}
        {list.length === 0 && (
          <p
            className="py-10 text-center text-sm"
            style={{ color: "var(--bos-muted)", gridColumn: "1 / -1" }}
          >
            Nothing published in this category yet.
          </p>
        )}
      </div>
    </section>
  );
}

function FilterableGrid({ cards, locale }: GridProps) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const cat = searchParams.get("category") ?? "all";

  const setCat = (next: string) => {
    const qs = next === "all" ? "" : `?category=${encodeURIComponent(next)}`;
    router.replace(`${pathname}${qs}`, { scroll: false });
  };

  return <GridSection cards={cards} locale={locale} cat={cat} onCat={setCat} />;
}

export function BlogIndexClient({ cards, locale }: GridProps) {
  // useSearchParams needs a Suspense boundary on a static route; the fallback
  // renders the same grid unfiltered, so there is no layout shift.
  return (
    <Suspense fallback={<GridSection cards={cards} locale={locale} cat="all" onCat={() => {}} />}>
      <FilterableGrid cards={cards} locale={locale} />
    </Suspense>
  );
}

