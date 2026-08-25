import Link from "next/link";

export interface BlogCardData {
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  readingTime: number | null;
  date: string | null;
  author: string;
  heroImage: string | null;
}

interface BlogCardProps {
  card: BlogCardData;
  href: string;
  variant?: "standard" | "featured";
  priority?: boolean;
}

function formatDate(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

/** Shared Grid 2 card used by the index and both public archive routes. */
export function BlogCard({ card, href, variant = "standard", priority = false }: BlogCardProps) {
  const dateLabel = formatDate(card.date);

  return (
    <article className="blog-public-card" data-variant={variant}>
      <Link href={href} className="blog-public-card__link">
        <div className="blog-public-card__media">
          {card.heroImage ? (
            // eslint-disable-next-line @next/next/no-img-element -- mixed local, generated, DB and Opinly URLs
            <img
              src={card.heroImage}
              alt={card.title}
              width={1200}
              height={750}
              loading={priority ? "eager" : "lazy"}
              fetchPriority={priority ? "high" : "auto"}
              decoding="async"
            />
          ) : (
            <div className="blog-public-card__placeholder" aria-hidden="true">
              <span>{card.category}</span>
            </div>
          )}
        </div>

        <div className="blog-public-card__body">
          <div className="blog-public-card__meta">
            <span>{card.category}</span>
            {card.readingTime !== null && <span>{card.readingTime} min read</span>}
          </div>
          <h3>{card.title}</h3>
          <p>{card.excerpt}</p>
          <div className="blog-public-card__footer">
            <span className="blog-public-card__author">
              <span className="blog-public-card__avatar" aria-hidden="true">
                {/* The public blog uses the FiveMCoach mark for the shared brand author. */}
                {/* eslint-disable-next-line @next/next/no-img-element -- small local brand avatar */}
                <img src="/brand/fivemcoach/mark-light.png" alt="" width={26} height={26} />
              </span>
              <span>{card.author}</span>
            </span>
            {dateLabel && <time dateTime={card.date ?? undefined}>{dateLabel}</time>}
          </div>
          <span className="blog-public-card__read">Read guide</span>
        </div>
      </Link>
    </article>
  );
}
