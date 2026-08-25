import { CampaignIllustration } from '@/components/ui/illustrations/campaign-illustration'
import { ChartIllustration } from '@/components/ui/illustrations/chart-illustration'
import { FingerprintIllustration } from '@/components/ui/illustrations/finger-print-illustration'
import { KitIllustration } from '@/components/ui/illustrations/kit-illustration'
import { MemoryUsageIllustration } from '@/components/ui/illustrations/memory-usage-illustration'
import { MessageIllustration } from '@/components/ui/illustrations/message-illustration'
import { UptimeIllustration } from '@/components/ui/illustrations/uptime-illustration'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { cn } from '@/lib/utils'
import type { ReactNode } from 'react'

export interface BentoTenItem {
    title: string
    description: string
    labels: readonly string[]
    visual: BentoTenVisual
}

export interface BentoTenVisual {
    title: string
    description: string
    labels: readonly [string, string, string]
    secondaryValue?: string
    summary?: string
}

interface BentoTenProps {
    id: string
    labelledBy: string
    header: ReactNode
    items: readonly [BentoTenItem, BentoTenItem, BentoTenItem, BentoTenItem, BentoTenItem, BentoTenItem, BentoTenItem]
    quote: { text: string; name: string; avatar: string }
}

export default function BentoTen({ id, labelledBy, header, items, quote }: BentoTenProps) {
    return (
        <section id={id} className="bg-background @container py-24" aria-labelledby={labelledBy}>
            <div className="mx-auto w-full max-w-5xl px-6 xl:px-0">
                {header}
                <div className="relative">
                    <PlusDecorator className="-translate-[calc(50%-0.5px)]" />
                    <PlusDecorator className="right-0 -translate-y-[calc(50%-0.5px)] translate-x-[calc(50%-0.5px)]" />
                    <PlusDecorator className="bottom-0 right-0 translate-x-[calc(50%-0.5px)] translate-y-[calc(50%-0.5px)]" />
                    <PlusDecorator className="bottom-0 -translate-x-[calc(50%-0.5px)] translate-y-[calc(50%-0.5px)]" />
                    <div className="@2xl:grid-cols-2 @4xl:grid-rows-[auto_1fr_auto] @4xl:grid-cols-3 *:hover:bg-foreground/2 @2xl:divide-x @4xl:*:[:nth-child(6)]:border-b-0 @4xl:*:[:nth-child(4)]:border-b-0 @2xl:*:[:nth-child(5)]:border-r-0 @4xl:*:[:nth-child(2)]:border-r @4xl:*:[:nth-child(4)]:border-r @2xl:*:[:nth-child(4)]:border-r-0 @2xl:*:[:nth-child(2)]:border-r-0 @4xl:*:[:nth-child(3)]:border-r-0 grid divide-y overflow-hidden border [--color-border:color-mix(in_oklab,var(--color-foreground)10%,transparent)] [--color-card:color-mix(in_oklab,var(--color-muted)15%,var(--color-background))] *:grid *:grid-rows-[1fr_auto] *:p-8">
                        <div className="space-y-8">
                            <div aria-hidden className="flex flex-col justify-center"><MessageIllustration author={items[0].visual.title} message={items[0].visual.labels.join(' · ')} avatar="/brand/fivemcoach/mark-dark.png" /></div>
                            <CardCopy item={items[0]} />
                        </div>
                        <div className="space-y-8">
                            <div aria-hidden><ChartIllustration primaryLabel={items[1].visual.labels[0]} secondaryLabel={items[1].visual.labels[1]} /></div>
                            <CardCopy item={items[1]} />
                        </div>
                        <div className="space-y-8">
                            <div aria-hidden><MemoryUsageIllustration label={items[2].visual.title} detail={items[2].visual.description} outcome={items[2].visual.labels[2]} /></div>
                            <CardCopy item={items[2]} />
                        </div>
                        <div className="@4xl:row-span-2">
                            <div aria-hidden className="flex flex-col justify-center"><KitIllustration title={items[3].visual.title} description={items[3].visual.description} labels={items[3].visual.labels} /></div>
                            <CardCopy item={items[3]} />
                        </div>
                        <div className="@2xl:col-span-2 @2xl:grid-cols-2 @2xl:!pb-0 relative grid gap-8">
                            <PlusDecorator className="@4xl:block -translate-[calc(50%+0.5px)] hidden" />
                            <div aria-hidden className="@2xl:pr-4"><CampaignIllustration title={items[4].visual.title} subtitle={items[4].visual.description} firstLabel={items[4].visual.labels[0]} firstValue={items[4].visual.labels[1]} secondLabel={items[4].visual.labels[2]} secondValue={items[4].visual.secondaryValue ?? items[4].visual.title} connected={items[4].labels[0]} summary={items[4].visual.summary ?? items[4].visual.labels.join(' · ')} /></div>
                            <div className="@2xl:pl-4 flex flex-col justify-between gap-8">
                                <CardCopy item={items[4]} />
                                <blockquote className="before:bg-primary relative max-w-xl pl-4 before:absolute before:inset-y-0 before:left-0 before:w-0.5 before:rounded-full">
                                    <p className="text-muted-foreground text-base">{quote.text}</p>
                                    <footer className="mt-4 flex items-center gap-2"><Avatar className="ring-foreground/10 size-6 border border-transparent shadow ring-1"><AvatarImage src={quote.avatar} alt={quote.name} /><AvatarFallback>{quote.name.slice(0, 1)}</AvatarFallback></Avatar><cite>{quote.name}</cite></footer>
                                </blockquote>
                            </div>
                        </div>
                        <div className="space-y-8">
                            <div aria-hidden><FingerprintIllustration /></div>
                            <CardCopy item={items[6]} />
                        </div>
                        <div className="space-y-8">
                            <div aria-hidden className="flex flex-col justify-center"><UptimeIllustration label={items[5].visual.title} value={items[5].visual.labels[2]} /></div>
                            <CardCopy item={items[5]} />
                        </div>
                    </div>
                </div>
            </div>
        </section>
    )
}

function CardCopy({ item }: { item: BentoTenItem }) {
    return <div><h3 className="text-foreground font-semibold">{item.title}</h3><p className="text-muted-foreground mt-2">{item.description}</p></div>
}

const PlusDecorator = ({ className }: { className?: string }) => <div aria-hidden className={cn('mask-radial-from-15% before:bg-foreground/25 after:bg-foreground/25 absolute size-3 before:absolute before:inset-0 before:m-auto before:h-px after:absolute after:inset-0 after:m-auto after:w-px', className)} />
