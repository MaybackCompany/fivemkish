import "../../blog-os.css";

import type { Metadata } from "next";
import type { CSSProperties } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DEFAULT_LOCALE, LOCALES, type Locale } from "@/i18n/config";
import { defaultOgImages, localeUrl, pageAlternates } from "@/lib/seo-meta";
import { publisherRef } from "@/lib/brand";
import { blogFontVars } from "@/lib/blog-fonts";
import { fetchOpinlyAuthor, opinlyImageUrl } from "@/lib/opinly";
import { categoryHue } from "../../category-hue";

// Opinly author page: /blog/authors/[slug], fed by /v1/content/authors/{slug}.
// Distinct from the curated /authors/* E-E-A-T pages (e.g. /authors/kishi) —
// this namespace belongs to the Opinly blog source.

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ locale: string; slug: string }>;
}

function isLocale(locale: string): locale is Locale {
  return (LOCALES as readonly string[]).includes(locale);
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

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: rawLocale, slug } = await params;
  const locale = isLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE;
  const author = await fetchOpinlyAuthor(slug);
  if (!author) notFound();

  const title = `${author.name}, Author | FiveM Coach`;
  const description = author.bio || `Guides and articles by ${author.name} on FiveM Coach.`;

  return {
    title,
    description,
    alternates: pageAlternates(locale, `/blog/authors/${slug}`),
    openGraph: {
      title,
      description,
      url: localeUrl(locale, `/blog/authors/${slug}`),
      type: "profile",
      siteName: "FiveM Coach",
      images: defaultOgImages(title),
    },
  };
}

export default async function BlogAuthorPage({ params }: Props) {
  const { locale: rawLocale, slug } = await params;
  if (!isLocale(rawLocale)) notFound();

  const author = await fetchOpinlyAuthor(slug);
  if (!author) notFound();

  const url = localeUrl(rawLocale, `/blog/authors/${slug}`);
  const avatar = opinlyImageUrl(author.image?.fileKey);

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "ProfilePage",
      url,
      mainEntity: {
        "@type": "Person",
        name: author.name,
        url,
        ...(author.bio ? { description: author.bio } : {}),
        ...(avatar ? { image: avatar } : {}),
      },
      publisher: publisherRef(),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: localeUrl(rawLocale, "") },
        { "@type": "ListItem", position: 2, name: "Blog", item: localeUrl(rawLocale, "/blog") },
        { "@type": "ListItem", position: 3, name: author.name, item: url },
      ],
    },
  ];

  return (
    <div className={`blog-os min-h-screen ${blogFontVars}`}>
      {jsonLd.map((schema, i) => (
        <script
          key={i}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
        />
      ))}

      <main id="main-content" className="pb-20">
        <header
          className="aurora"
          style={{ borderBottom: "1px solid var(--bos-border-soft)", paddingBottom: 40, marginBottom: 40 }}
        >
          <div className="idx-hero">
            <div style={{ marginBottom: 16 }}>
              <Link href={`/${rawLocale}/blog`} className="bos-btn sm">
                All guides
              </Link>
            </div>
            <span className="bos-badge">Author</span>
            <div style={{ display: "flex", alignItems: "center", gap: 16, marginTop: 12 }}>
              {avatar ? (
                // eslint-disable-next-line @next/next/no-img-element -- remote CDN URL, explicit dims
                <img
                  src={avatar}
                  alt={author.name}
                  width={64}
                  height={64}
                  style={{ borderRadius: "50%", objectFit: "cover" }}
                  decoding="async"
                />
              ) : (
                <span
                  aria-hidden="true"
                  style={{
                    width: 64,
                    height: 64,
                    borderRadius: "50%",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    background: "var(--bos-border-soft)",
                    fontWeight: 700,
                  }}
                >
                  {initials(author.name)}
                </span>
              )}
              <h1 style={{ margin: 0 }}>{author.name}</h1>
            </div>
            {author.bio && <p style={{ marginTop: 14 }}>{author.bio}</p>}
          </div>
        </header>

        <section className="pub-wrap" aria-label={`Guides by ${author.name}`}>
          <h2 className="related-head">Guides by {author.name}</h2>
          {author.posts.length === 0 ? (
            <p style={{ color: "var(--bos-muted)", fontSize: 15 }}>No published posts yet.</p>
          ) : (
            <div className="related-grid cols3">
              {author.posts.map((p) => {
                const category = p.category?.name ?? "Guide";
                return (
                  <Link key={p.slug} href={`/${rawLocale}/blog/${p.slug}`} className="related-card">
                    <div
                      className="meta"
                      style={{ marginBottom: 8, "--cat-h": categoryHue(category) } as CSSProperties}
                    >
                      <span className="cat">
                        <span className="dot" aria-hidden />
                        {category}
                      </span>
                      <span>·</span>
                      <span>{fmtDate(p.firstPublishedAt)}</span>
                    </div>
                    <div className="t">{p.title}</div>
                    <p style={{ color: "var(--bos-muted)", fontSize: 14, margin: "8px 0 0" }}>
                      {p.description}
                    </p>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

