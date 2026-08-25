'use client'

import { ChevronRight, Star } from '@/components/icons'
import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import Link from 'next/link'
import * as Tabs from '@radix-ui/react-tabs'
import Image from 'next/image'
import { FEATURED_TESTIMONIALS } from '@/data/testimonials'
import { nextTestimonialId, STORY_IDS, type TestimonialId } from './testimonials-5-rotation'

const STORIES = {
    reem: {
        ...FEATURED_TESTIMONIALS[0],
        tab: 'Reem',
        summaryKey: 'reem',
        href: '/customer-stories',
        color: 'var(--fcm-accent)',
    },
    teelee: {
        ...FEATURED_TESTIMONIALS[1],
        tab: 'TeeLee',
        summaryKey: 'teelee',
        href: '/customer-stories',
        color: 'var(--fcm-ink)',
    },
    tom: {
        ...FEATURED_TESTIMONIALS[2],
        tab: 'Tom',
        summaryKey: 'tom',
        href: '/customer-stories',
        color: 'var(--fcm-accent-edge)',
    },
} as const

export default function TestimonialsSection() {
    const t = useTranslations('landingV3.testimonials')
    const [testimonial, setTestimonial] = useState<TestimonialId>('reem')
    const [indicator, setIndicator] = useState<{ left: number; width: number; color: string }>({ left: 0, width: 0, color: STORIES.reem.color })
    const [paused, setPaused] = useState(false)
    const rootRef = useRef<HTMLDivElement>(null)
    const shouldReduceMotion = useReducedMotion()
    const motionDisabled = shouldReduceMotion === true

    useLayoutEffect(() => {
        const activeTrigger = rootRef.current?.querySelector<HTMLElement>(`[data-testimonial-id="${testimonial}"]`)
        if (!activeTrigger) return
        setIndicator({ left: activeTrigger.offsetLeft, width: activeTrigger.offsetWidth, color: STORIES[testimonial].color })
    }, [testimonial])

    useEffect(() => {
        if (paused || motionDisabled) return
        const timer = window.setTimeout(() => {
            setTestimonial(nextTestimonialId(testimonial))
        }, 8000)
        return () => window.clearTimeout(timer)
    }, [motionDisabled, paused, testimonial])

    return (
        <section id="proof" className="bg-background py-16 md:py-24" aria-label={t('title')}>
            <div className="mx-auto max-w-5xl px-6">
                <Tabs.Root
                    ref={rootRef}
                    className="mx-auto max-w-3xl"
                    value={testimonial}
                    onValueChange={(value) => setTestimonial(value as TestimonialId)}
                    onPointerEnter={() => setPaused(true)}
                    onPointerLeave={() => setPaused(false)}
                    onFocusCapture={() => setPaused(true)}
                    onBlurCapture={(event) => {
                        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPaused(false)
                    }}>
                    <div className="relative my-12 -ml-6 w-fit p-0.5">
                        <div className="border-foreground/10 mask-x-from-75% mask-l-from-95% absolute -inset-y-px -left-2 -right-8 border-y"></div>
                        <motion.span
                            animate={{ x: indicator.left + 20, width: Math.max(0, indicator.width - 44) }}
                            layout={!motionDisabled}
                            transition={motionDisabled ? { duration: 0 } : { type: 'spring', bounce: 0.2, duration: 0.5 }}
                            style={{ backgroundColor: indicator.color }}
                            className="absolute bottom-0 flex h-px translate-y-px rounded-full"
                        />
                        <Tabs.List className="flex items-center gap-1" aria-label={t('eyebrow')}>
                            {STORY_IDS.map((id) => (
                                <Tabs.Trigger
                                    key={id}
                                    value={id}
                                    data-testimonial-id={id}
                                    className="hover:bg-foreground/5 not-last:before:absolute not-last:before:-right-[2.5px] not-last:before:inset-y-0.5 not-last:before:w-px not-last:before:bg-foreground/10 relative flex h-10 items-center rounded px-6 transition-all duration-200">
                                    <span className="text-sm font-semibold tracking-[-0.02em] text-foreground">{STORIES[id].tab}</span>
                                </Tabs.Trigger>
                            ))}
                        </Tabs.List>
                    </div>
                    {STORY_IDS.map((id) => {
                        const story = STORIES[id]
                        return (
                            <Tabs.Content key={id} value={id} data-evidence-id={story.evidenceId}>
                                <div className="mt-12 space-y-8 border-b pb-12">
                                    <div className="flex items-center gap-1" role="img" aria-label={t('rating')}>
                                        {Array.from({ length: 5 }, (_, index) => (
                                            <Star key={index} className="size-4 fill-orange-500 stroke-orange-500" aria-hidden="true" />
                                        ))}
                                    </div>
                                    <p className="md:text-2xl/8.5 text-balance text-xl font-medium">{t(`summaries.${story.summaryKey}`)}</p>
                                    <Link href={story.href} className={cn(buttonVariants({ size: 'sm', variant: 'outline' }), 'pr-1.5')}>
                                        {t('cta')}
                                        <ChevronRight className="scale-90 opacity-50" strokeWidth="2.5" />
                                    </Link>
                                </div>
                                <div className="border-background border-t pt-12">
                                    <p className={'text-balance text-lg before:mr-1 before:content-["\\201C"] after:ml-1 after:content-["\\201D"]'}>{story.quote}</p>
                                    <div className="mt-6 flex items-center gap-3">
                                        <div className="ring-foreground/10 aspect-square size-10 overflow-hidden rounded-lg border border-transparent shadow-md shadow-black/15 ring-1">
                                            <Image src={story.avatar} alt={story.name} width={120} height={120} className="size-full object-cover" />
                                        </div>
                                        <div className="space-y-px">
                                            <p className="text-sm font-medium">{story.name}</p>
                                            <p className="text-muted-foreground text-xs">{story.role}</p>
                                        </div>
                                    </div>
                                </div>
                            </Tabs.Content>
                        )
                    })}
                </Tabs.Root>
            </div>
        </section>
    )
}
