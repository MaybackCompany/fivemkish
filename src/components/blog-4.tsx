'use client'

import { IconChevronRight } from '@tabler/icons-react'
import Image from 'next/image'
import Link from 'next/link'
import { useMemo, useState } from 'react'
import { cn } from '@/lib/utils'

export interface BlogFourArticle {
    slug: string
    title: string
    description: string
    category: string
    image: string
    date: string | null
    href: string
    author: string
}

interface BlogFourProps { articles: BlogFourArticle[] }

const FALLBACK_AUTHOR_IMAGE = '/brand/fivemcoach/mark-light.png'

function formatDate(date: string | null) {
    if (!date) return 'FiveMCoach guide'
    const parsed = new Date(date)
    if (Number.isNaN(parsed.getTime())) return date
    return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(parsed)
}

/** Exact Tailark blog-blocks-4 composition, bound to FiveMCoach's live article data. */
export default function BlogFour({ articles: rawArticles }: BlogFourProps) {
    const [activeFilter, setActiveFilter] = useState('all')
    const filters = useMemo(() => ['all', ...Array.from(new Set(rawArticles.map((article) => article.category).filter(Boolean))).sort((a, b) => a.localeCompare(b))], [rawArticles])
    const categoryCounts = useMemo(() => {
        const counts = new Map<string, number>([['all', rawArticles.length]])
        for (const article of rawArticles) counts.set(article.category, (counts.get(article.category) ?? 0) + 1)
        return counts
    }, [rawArticles])
    const articles = useMemo(() => activeFilter === 'all' ? rawArticles : rawArticles.filter((article) => article.category === activeFilter), [activeFilter, rawArticles])
    const topArticles = articles.slice(0, 2)
    const moreArticles = articles.slice(2)

    return (
        <section data-template="blog-blocks-4" className="bg-background @container py-16 md:py-24">
            <div className="mx-auto max-w-5xl px-6">
                <div className="max-w-md">
                    <span className="text-muted-foreground">FiveMCoach Journal</span>
                    <h1 className="text-muted-foreground mt-4 text-balance text-4xl font-semibold">Practical FiveM guidance from <strong className="text-foreground font-semibold">people who build it</strong></h1>
                </div>
                <div className="-ml-0.5 mb-6 mt-12 flex justify-between gap-4 max-md:-mx-6 md:mt-16">
                    <div className="-ml-0.5 flex snap-x snap-mandatory overflow-x-auto py-3 max-md:px-6" aria-label="Filter articles by category">
                        {filters.map((category) => <button key={category} type="button" onClick={() => setActiveFilter(category)} disabled={(categoryCounts.get(category) ?? 0) === 0} aria-pressed={activeFilter === category} className="text-muted-foreground group snap-center px-1 disabled:pointer-events-none disabled:opacity-50"><span className={cn('flex w-fit items-center gap-2 rounded-md px-3 py-1 text-sm transition-colors [&>svg]:size-4', activeFilter === category ? 'bg-card ring-border shadow-black/6.5 text-primary font-medium shadow-sm ring-1' : 'hover:text-foreground group-hover:bg-foreground/5')}><span className="capitalize">{category === 'all' ? 'All' : category}</span></span></button>)}
                    </div>
                </div>
                {topArticles.length > 0 ? <div className="relative"><div className="grid gap-6 sm:gap-8 md:grid-cols-2 lg:gap-12">{topArticles.map((article, index) => <FeaturedArticle key={article.slug} article={article} index={index} />)}</div></div> : <p className="text-muted-foreground py-12">No published articles match this category yet.</p>}
                {moreArticles.length > 0 && <div className="mt-12 md:mt-16"><div className="relative space-y-8"><h2 className="text-foreground text-2xl font-semibold">More Articles</h2><div className="grid gap-6 sm:grid-cols-2 sm:gap-x-8 sm:gap-y-12 lg:grid-cols-3">{moreArticles.map((article, index) => <BlogFourArticleCard key={article.slug} article={article} index={index} />)}</div></div></div>}
            </div>
        </section>
    )
}

function ArticleAuthor({ article }: { article: BlogFourArticle }) {
    return <div className="grid grid-cols-[auto_1fr] items-center gap-2"><div className="ring-border-illustration bg-card aspect-square size-6 overflow-hidden rounded-md border border-transparent shadow-md shadow-black/15 ring-1"><Image src={FALLBACK_AUTHOR_IMAGE} alt="" width={46} height={46} className="size-full object-cover" /></div><span className="text-muted-foreground line-clamp-1 text-sm">{article.author}</span></div>
}

function ReadLink({ article }: { article: BlogFourArticle }) {
    return <div className="flex h-6 items-center"><span aria-label={`Read ${article.title}`} className="text-primary group-hover:text-foreground flex items-center gap-1 text-sm font-medium transition-colors duration-200">Read<IconChevronRight strokeWidth={2.5} aria-hidden="true" className="size-3.5 translate-y-px duration-200 group-hover:translate-x-0.5" /></span></div>
}

function FeaturedArticle({ article, index }: { article: BlogFourArticle; index: number }) {
    return <div className="group relative"><article className="group relative space-y-6 rounded-xl"><ArticleImage article={article} index={index} priority={index === 0} /><div className="grid gap-3 p-0.5"><time className="text-muted-foreground text-sm" dateTime={article.date ?? undefined}>{formatDate(article.date)}</time><h2 className="text-foreground text-balance text-lg font-semibold md:text-xl"><Link href={article.href} className="before:absolute before:inset-0">{article.title}</Link></h2><p className="text-muted-foreground">{article.description}</p><div className="grid grid-cols-[1fr_auto] items-end gap-2 pt-4"><ArticleAuthor article={article} /><ReadLink article={article} /></div></div></article></div>
}

export function BlogFourArticleCard({ article, index = 0 }: { article: BlogFourArticle; index?: number }) {
    return <article className="group relative space-y-4 duration-200"><ArticleImage article={article} index={index} /><time className="text-muted-foreground text-sm" dateTime={article.date ?? undefined}>{formatDate(article.date)}</time><h3 className="text-foreground font-semibold"><Link href={article.href} className="before:absolute before:inset-0">{article.title}</Link></h3><p className="text-muted-foreground">{article.description}</p><div className="grid grid-cols-[1fr_auto] items-end gap-2 pt-4"><ArticleAuthor article={article} /><ReadLink article={article} /></div></article>
}

function ArticleImage({ article, index, priority = false }: { article: BlogFourArticle; index: number; priority?: boolean }) {
    const isDynamicLocalImage = article.image.startsWith("/") && article.image.includes("?");

    return <div className="bg-card/75 ring-border-illustration hover:bg-card/50 rounded-xl border border-transparent p-0.5 shadow-md ring-1"><div className="before:border-border-illustration relative aspect-video overflow-hidden rounded-[10px] before:absolute before:inset-0 before:rounded-[10px] before:border"><Image src={article.image} alt={article.title} width={6394} height={4500} className="h-full w-full object-cover" sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" loading={index < 3 ? 'eager' : 'lazy'} priority={priority} unoptimized={isDynamicLocalImage} /></div></div>
}
