"use client";

import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { BlogCard, type BlogCardData } from "@/components/blog/BlogCard";
import { BlogGridRow } from "@/components/blog/BlogGrid";
import { localePathPrefix } from "@/i18n/config";

export type IndexCard = BlogCardData;

interface GridProps {
  cards: IndexCard[];
  locale: string;
}

interface GridSectionProps extends GridProps {
  cat: string;
  onCat: (next: string) => void;
}

export function filterBlogCards(cards: IndexCard[], category: string, query: string): IndexCard[] {
  const needle = query.trim().toLocaleLowerCase();
  return cards.filter((card) => {
    const categoryMatches = category === "all" || card.category === category;
    if (!categoryMatches) return false;
    if (!needle) return true;
    return [card.title, card.excerpt, card.category, card.author]
      .join(" ")
      .toLocaleLowerCase()
      .includes(needle);
  });
}

function GridSection({ cards, locale, cat, onCat }: GridSectionProps) {
  const [query, setQuery] = useState("");
  const categories = useMemo(
    () => Array.from(new Set(cards.map((card) => card.category).filter(Boolean))).sort((a, b) => a.localeCompare(b)),
    [cards],
  );
  const active = categories.includes(cat) ? cat : "all";
  const list = useMemo(() => filterBlogCards(cards, active, query), [active, cards, query]);

  const clearFilters = () => {
    setQuery("");
    onCat("all");
  };

  return (
    <>
      <BlogGridRow>
        <section className="blog-grid2-toolbar" aria-labelledby="latest-guides-heading">
          <div className="blog-grid2-toolbar__heading">
            <span>Latest from FiveMCoach</span>
            <h2 id="latest-guides-heading">Guides for the next decision.</h2>
          </div>

          <div className="blog-grid2-toolbar__actions">
            <label className="blog-grid2-search">
              <span>Search guides</span>
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Framework, Tebex, performance..."
                autoComplete="off"
              />
            </label>
            <Link href="/rss.xml" className="blog-grid2-rss">
              RSS feed
            </Link>
          </div>

          <div className="blog-grid2-categories" aria-label="Filter guides by topic">
            <button type="button" aria-pressed={active === "all"} onClick={() => onCat("all")}>
              All
            </button>
            {categories.map((category) => (
              <button
                key={category}
                type="button"
                aria-pressed={active === category}
                onClick={() => onCat(category)}
              >
                {category}
              </button>
            ))}
          </div>
          <p className="blog-grid2-results" aria-live="polite">
            {list.length} {list.length === 1 ? "guide" : "guides"}
          </p>
        </section>
      </BlogGridRow>

      <BlogGridRow flush>
        <section className="blog-grid2-cards" aria-label="Published guides">
          {list.map((card) => (
            <BlogCard
              key={card.slug}
              card={card}
              href={`${localePathPrefix(locale)}/blog/${card.slug}`}
            />
          ))}
          {list.length === 0 && (
            <div className="blog-grid2-empty">
              <h3>No matching guides.</h3>
              <p>Try another term or return to the full library.</p>
              <button type="button" className="bos-btn sm" onClick={clearFilters}>
                Clear filters
              </button>
            </div>
          )}
        </section>
      </BlogGridRow>
    </>
  );
}

function FilterableGrid({ cards, locale }: GridProps) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const cat = searchParams.get("category") ?? "all";

  const setCat = (next: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (next === "all") params.delete("category");
    else params.set("category", next);
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };

  return <GridSection cards={cards} locale={locale} cat={cat} onCat={setCat} />;
}

export function BlogIndexClient({ cards, locale }: GridProps) {
  return (
    <Suspense fallback={<GridSection cards={cards} locale={locale} cat="all" onCat={() => {}} />}>
      <FilterableGrid cards={cards} locale={locale} />
    </Suspense>
  );
}
