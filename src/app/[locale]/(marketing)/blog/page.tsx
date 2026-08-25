import type { Metadata } from 'next'
import BlogFour, { type BlogFourArticle } from '@/components/blog-4'
import { POSTS } from '@/content/blog/posts'
import { publishedArticleCards } from '@/lib/blog-public'
import { localePathPrefix, DEFAULT_LOCALE, LOCALE_META, LOCALES, type Locale } from '@/i18n/config'
import { DEFAULT_OG_IMAGE, defaultOgImages, localeUrl, pageAlternates, SITE_URL } from '@/lib/seo-meta'
import { publisherRef } from '@/lib/brand'
import { NewsletterForm } from './NewsletterForm'
import { blogEditorialImage } from '@/lib/blog-images'
import { fetchOpinlyPosts, opinlyImageUrl, type OpinlyListPost } from '@/lib/opinly'
import { type CanonicalRouteContext, resolveRouteDisposition } from '@/lib/public-routes'
import { serializeJsonLd } from '@/lib/jsonld'
import { isLaunchApprovedContent, launchReadyStaticPosts } from '@/lib/content-launch-policy'

export const dynamic = 'force-dynamic'

interface BlogPageProps {
  params: Promise<{ locale: string }>
  searchParams: Promise<{ cursor?: string }>
}

function isLocale(locale: string): locale is Locale {
  return (LOCALES as readonly string[]).includes(locale)
}

function absoluteImage(src: string): string {
  return new URL(src, SITE_URL).toString()
}

function isCanonicalBlogSlug(slug: string, indexEvidence?: CanonicalRouteContext['indexEvidence']): boolean {
  return resolveRouteDisposition(`/blog/${slug}`, { indexEvidence }).disposition === 'index'
}

export async function generateMetadata({ params, searchParams }: BlogPageProps): Promise<Metadata> {
  const { locale: rawLocale } = await params
  const { cursor } = await searchParams
  const locale = isLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE
  const url = localeUrl(locale, '/blog')
  const title = 'FiveM Blog: Server Fixes, Frameworks and Growth | FiveM Coach'
  const description = 'FiveM guides that fix real problems: QBCore, QBox and ESX compatibility, server.cfg tuning, Tebex setup and player growth, written by the FiveMCoach team.'

  return {
    title,
    description,
    alternates: pageAlternates(locale, '/blog'),
    ...(cursor ? { robots: { index: false, follow: true } } : {}),
    openGraph: { title, description, url, type: 'website', siteName: 'FiveM Coach', locale: LOCALE_META[locale].intlLocale, images: defaultOgImages(title) },
    twitter: { card: 'summary_large_image', title, description, images: [DEFAULT_OG_IMAGE] },
  }
}

function buildBlogListJsonLd(locale: Locale, cards: BlogFourArticle[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Blog',
    name: 'FiveM Coach Blog',
    url: localeUrl(locale, '/blog'),
    description: 'FiveM server audit, framework, script compatibility, Tebex, server.cfg, and Discord setup guides from the FiveM Coach team.',
    publisher: publisherRef(),
    blogPost: cards.map((card) => ({
      '@type': 'BlogPosting',
      headline: card.title,
      description: card.description,
      url: localeUrl(locale, `/blog/${card.slug}`),
      ...(card.date ? { datePublished: card.date } : {}),
      author: { '@type': 'Person', name: card.author },
      image: absoluteImage(card.image),
    })),
  }
}

function opinlyCard(post: OpinlyListPost, locale: Locale): BlogFourArticle {
  const category = post.category?.name ?? 'Guide'
  const author = post.author?.name ?? 'FiveM Coach'
  return {
    slug: post.slug,
    title: post.title,
    description: post.description,
    category,
    date: post.firstPublishedAt,
    author,
    href: `${localePathPrefix(locale)}/blog/${post.slug}`,
    image: blogEditorialImage({ image: opinlyImageUrl(post.image?.fileKey), slug: post.slug, category }),
  }
}

export default async function BlogPage({ params, searchParams }: BlogPageProps) {
  const { locale: rawLocale } = await params
  const { cursor } = await searchParams
  const locale = isLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE
  const staticSlugs = new Set(POSTS.map((post) => post.slug))
  const dbArticles = (await publishedArticleCards().catch(() => [])).filter((article) => !staticSlugs.has(article.slug) && isCanonicalBlogSlug(article.slug, 'approved-dynamic-blog'))
  const opinlyPage = await fetchOpinlyPosts({ limit: 100, ...(cursor ? { cursor } : {}) })

  const ownedCards: BlogFourArticle[] = [
    ...launchReadyStaticPosts(POSTS).filter((post) => isCanonicalBlogSlug(post.slug)).map((post) => ({
      slug: post.slug,
      title: post.title,
      description: post.description,
      category: post.category,
      date: post.publishedAt,
      author: post.author.name,
      href: `${localePathPrefix(locale)}/blog/${post.slug}`,
      image: blogEditorialImage({ image: post.heroImage, slug: post.slug, category: post.category }),
    })),
    ...dbArticles.map((article) => {
      const category = article.category || article.cluster
      const author = 'FiveM Coach'
      return {
        slug: article.slug,
        title: article.title,
        description: article.excerpt,
        category,
        date: article.publishedAt?.toISOString() ?? null,
        author,
        href: `${localePathPrefix(locale)}/blog/${article.slug}`,
        image: blogEditorialImage({ image: article.heroImage, slug: article.slug, category }),
      }
    }),
  ]
  const ownedSlugs = new Set(ownedCards.map((card) => card.slug))
  const opinlyCards = (opinlyPage?.data ?? []).filter((post) => isLaunchApprovedContent({ source: 'opinly', slug: post.slug, qualityAdapterApproved: false }) && !staticSlugs.has(post.slug) && !ownedSlugs.has(post.slug) && isCanonicalBlogSlug(post.slug, 'approved-dynamic-blog')).map((post) => opinlyCard(post, locale))
  const allCards = (cursor ? opinlyCards : [...ownedCards, ...opinlyCards]).sort((a, b) => (b.date ? Date.parse(b.date) : 0) - (a.date ? Date.parse(a.date) : 0))
  const jsonLd = buildBlogListJsonLd(locale, allCards)

  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />
    <main id="main-content"><BlogFour articles={allCards} />
      <section className="mx-auto max-w-5xl px-6 pb-16 md:pb-24" aria-labelledby="blog-newsletter-heading">
        <div className="rounded-2xl border border-border bg-card p-6 md:p-8">
          <span className="text-muted-foreground text-sm">The FiveM Builder Brief</span>
          <h2 id="blog-newsletter-heading" className="mt-3 text-2xl font-semibold text-foreground">One useful FiveM decision, in your inbox.</h2>
          <p className="mt-2 max-w-xl text-muted-foreground">One practical problem, one clearer decision, and one actionable next step. No filler.</p>
          <div className="mt-6"><NewsletterForm /></div>
        </div>
      </section>
    </main>
  </>
}
