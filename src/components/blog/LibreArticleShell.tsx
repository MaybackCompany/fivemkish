import type { HTMLAttributes, ReactNode } from "react";
import Link from "next/link";
import { localePathPrefix } from "@/i18n/config";
import { cn } from "@/lib/utils";

export interface LibreArticleAuthor {
  name: string;
  href?: string;
  image?: string | null;
}

interface LibreArticleShellProps {
  locale: string;
  title: string;
  description?: string | null;
  category: string;
  readingTime?: number | null;
  publishedAt?: string | null;
  updatedAt?: string | null;
  authors: LibreArticleAuthor[];
  reviewedBy?: string | null;
  cover: string;
  coverAlt?: string;
  rail?: ReactNode;
  children: ReactNode;
  after?: ReactNode;
}

function formatDate(iso?: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .map((word) => word[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function categorySlug(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function Grid2ArticleContainer({
  className,
  children,
  asGrid = false,
  decorators = 2,
  ...props
}: HTMLAttributes<HTMLDivElement> & { asGrid?: boolean; decorators?: number }) {
  const decoratorCount = decorators / 2;

  return (
    <div
      {...props}
      className="@container grid grid-cols-[auto_1fr_auto] lg:grid-cols-[1fr_auto_1fr]"
    >
      <div className="grid" style={{ gridTemplateColumns: `repeat(${decoratorCount}, minmax(0, 1fr))` }}>
        {Array.from({ length: decoratorCount }).map((_, index) => (
          <Grid2Decorator key={index} className="w-full" />
        ))}
      </div>
      <div className={cn("mx-auto w-full max-w-276 lg:min-w-276", !asGrid && "p-[0.5px]")}>
        {asGrid ? (
          <div
            className={cn(
              "grid *:p-[0.5px] **:data-grid-content:h-full **:data-grid-content:rounded **:data-grid-content:bg-card/90",
              className,
            )}
          >
            {children}
          </div>
        ) : (
          <div data-slot="content" className={cn("h-full rounded bg-card/90", className)}>
            {children}
          </div>
        )}
      </div>
      <div className="grid" style={{ gridTemplateColumns: `repeat(${decoratorCount}, minmax(0, 1fr))` }}>
        {Array.from({ length: decoratorCount }).map((_, index) => (
          <Grid2Decorator key={index} />
        ))}
      </div>
    </div>
  );
}

function Grid2Decorator({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("p-[0.5px]", className)}>
      <div className="h-full w-2 rounded bg-card/90 md:w-6 lg:w-full" />
    </div>
  );
}

/** Exact Tailark grid-2-blog-article-one composition with FiveMCoach content. */
export function LibreArticleShell({
  locale,
  title,
  description,
  category,
  readingTime,
  publishedAt,
  updatedAt,
  authors,
  reviewedBy,
  cover,
  coverAlt,
  rail,
  children,
  after,
}: LibreArticleShellProps) {
  const prefix = localePathPrefix(locale);
  const dateValue = updatedAt ?? publishedAt;
  const dateLabel = formatDate(dateValue);

  return (
    <main
      id="main-content"
      className="grid2-blog-article-one"
      data-template="grid-2-blog-article-one"
    >
      <article>
        <Grid2ArticleContainer className="p-6 lg:p-12">
          <header className="max-w-2xl">
            <nav aria-label="Breadcrumb">
              <ol className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
                <li>
                  <Link className="transition-colors hover:text-foreground" href={`${prefix}/blog`}>
                    Blog
                  </Link>
                </li>
                <li aria-hidden="true">/</li>
                <li>
                  <Link
                    className="text-foreground transition-colors hover:text-foreground/80"
                    href={`${prefix}/blog/category/${categorySlug(category)}`}
                  >
                    {category}
                  </Link>
                </li>
              </ol>
            </nav>
            <h1 className="mt-6 text-balance text-3xl font-bold text-foreground md:text-4xl">
              {title}
            </h1>
          </header>
        </Grid2ArticleContainer>

        <Grid2ArticleContainer className="grid-cols-[auto_1fr]" asGrid>
          <div>
            <div data-grid-content className="max-w-3xl p-6 lg:p-12">
              <div className="relative overflow-hidden rounded-xl border shadow shadow-black/5">
                {/* eslint-disable-next-line @next/next/no-img-element -- mixed local, DB and Opinly URLs */}
                <img
                  src={cover}
                  alt={coverAlt || title}
                  width={1200}
                  height={675}
                  className="aspect-video w-full object-cover"
                  loading="eager"
                  fetchPriority="high"
                  decoding="async"
                />
              </div>
              <div>
                {description && <p className="dek my-12 text-xl text-foreground md:text-2xl">{description}</p>}
                <div className="grid2-blog-article-one__content">{children}</div>
              </div>
            </div>
          </div>

          <div className="max-lg:hidden">
            <div data-grid-content>
              <div className="h-fit p-6 lg:sticky lg:top-20 lg:p-12">
                {rail && <div className="grid2-blog-article-one__rail">{rail}</div>}
                <div className="mt-6">
                  <h4 className="mb-4 text-sm font-semibold text-foreground">Written by</h4>
                  <div className="flex flex-col gap-4">
                    {authors.map((author) => {
                      const identity = (
                        <>
                          <span className="ring-border-illustration grid aspect-square size-6 place-items-center overflow-hidden rounded-md border border-transparent bg-card text-[9px] font-semibold shadow-md shadow-black/15 ring-1">
                            {author.image ? (
                              // eslint-disable-next-line @next/next/no-img-element -- author images may be CMS-hosted
                              <img src={author.image} alt="" width={24} height={24} className="size-full object-cover" />
                            ) : (
                              initials(author.name)
                            )}
                          </span>
                          <span className="line-clamp-1 text-sm text-foreground">{author.name}</span>
                        </>
                      );

                      return author.href ? (
                        <Link
                          key={author.name}
                          href={author.href}
                          className="grid grid-cols-[auto_1fr] items-center gap-2"
                        >
                          {identity}
                        </Link>
                      ) : (
                        <div key={author.name} className="grid grid-cols-[auto_1fr] items-center gap-2">
                          {identity}
                        </div>
                      );
                    })}
                  </div>
                  {reviewedBy && <p className="mt-4 text-sm text-muted-foreground">Reviewed by {reviewedBy}</p>}
                </div>

                {(dateLabel || readingTime != null) && (
                  <div className="mt-6">
                    <h4 className="mb-4 text-sm font-semibold text-foreground">Last updated</h4>
                    {dateLabel && (
                      <time className="block text-sm text-muted-foreground" dateTime={dateValue ?? undefined}>
                        {dateLabel}
                      </time>
                    )}
                    {readingTime != null && (
                      <span className="mt-1 block text-sm text-muted-foreground">{readingTime} min read</span>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </Grid2ArticleContainer>
      </article>

      {after && <div className="grid2-blog-article-one__after">{after}</div>}
    </main>
  );
}
