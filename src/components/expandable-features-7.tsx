'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Code2, ServerCog, Terminal } from '@/components/icons'
import { cn } from '@/lib/utils'
import { buttonVariants } from '@/components/ui/button'
import CodeBlockIllustration from '@/components/ui/illustrations/code-block-illustration'
import AiSearch2Illustration from '@/components/illustrations/ai-search-2'
import AiSummarizationIllustration from '@/components/illustrations/ai-summarization'
import { FEATURED_TESTIMONIALS, TESTIMONIALS } from '@/data/testimonials'
import { localizedPath } from '@/lib/member-navigation'

interface PersonaProps {
    copy: string
    avatar: string
    name: string
    role: string
}

const SERVER_OWNER_TESTIMONIAL = TESTIMONIALS.find(({ evidenceId }) => evidenceId === 'testimonial-cryvie')!

const Persona = ({ copy, avatar, name, role }: PersonaProps) => {
    return (
        <div className="relative mt-auto max-w-xl">
            <p className="text-foreground max-w-xs text-balance">{copy}</p>

            <div className="mt-4 flex items-center gap-2">
                <div className="before:border-foreground/10 relative size-10 overflow-hidden rounded-lg shadow before:absolute before:inset-0 before:rounded-lg before:border">
                    <Image
                        src={avatar}
                        alt={name}
                        width={56}
                        height={56}
                    />
                </div>

                <div className="space-y-0.5">
                    <p className="text-foreground text-sm font-medium">{name}</p>
                    <span className="text-muted-foreground block text-xs">{role}</span>
                </div>
            </div>
        </div>
    )
}

interface Feature {
    title: string
    label: string
    description: string
    ctaLabel: string
    ctaHref: string
    icon: typeof ServerCog
    supportiveContent: React.ReactNode
    illustration: React.ReactNode
    image: string
}

export default function ExpandableFeatures() {
    const t = useTranslations('landingV3.journey')
    const locale = useLocale()
    const [expandedIndex, setExpandedIndex] = useState<number>(0)
    const buttonsRef = useRef<(HTMLButtonElement | null)[]>([])
    const [indicatorStyle, setIndicatorStyle] = useState({ left: 0, width: 0 })
    const shouldReduceMotion = useReducedMotion()
    const features: Feature[] = [
        {
            title: t('tabs.server.title'),
            label: t('tabs.server.label'),
            description: t('tabs.server.body'),
            ctaLabel: t('tabs.server.cta'),
            ctaHref: localizedPath(locale, '/for/server-owners'),
            icon: ServerCog,
            supportiveContent: (
                <Persona
                    copy={SERVER_OWNER_TESTIMONIAL.quote}
                    avatar={SERVER_OWNER_TESTIMONIAL.avatar}
                    name={SERVER_OWNER_TESTIMONIAL.name}
                    role={SERVER_OWNER_TESTIMONIAL.role}
                />
            ),
            illustration: <AiSearch2Illustration key="server-owner" />,
            image: 'https://images.unsplash.com/photo-1600223260976-32a509b23602?q=80&w=2340&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D',
        },
        {
            title: t('tabs.developer.title'),
            label: t('tabs.developer.label'),
            description: t('tabs.developer.body'),
            ctaLabel: t('tabs.developer.cta'),
            ctaHref: localizedPath(locale, '/for/developers'),
            icon: Code2,
            supportiveContent: (
                <Persona
                    copy={FEATURED_TESTIMONIALS[2].quote}
                    avatar={FEATURED_TESTIMONIALS[2].avatar}
                    name={FEATURED_TESTIMONIALS[2].name}
                    role={FEATURED_TESTIMONIALS[2].role}
                />
            ),
            illustration: <CodeBlockIllustration key="developer" />,
            image: 'https://images.unsplash.com/photo-1712942107059-0ef8ba9efbf9?q=80&w=2340&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D',
        },
        {
            title: t('tabs.support.title'),
            label: t('tabs.support.label'),
            description: t('tabs.support.body'),
            ctaLabel: t('tabs.support.cta'),
            ctaHref: localizedPath(locale, '/checkup'),
            icon: Terminal,
            supportiveContent: (
                <Persona
                    copy={t('aiPersona.copy')}
                    avatar="/brand/fivemcoach/mark-dark.png"
                    name={t('aiPersona.name')}
                    role={t('aiPersona.role')}
                />
            ),
            illustration: <AiSummarizationIllustration key="ai-cli" />,
            image: 'https://images.unsplash.com/photo-1600223260976-32a509b23602?q=80&w=2340&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90b3J8fHx8fA%3D%3D',
        },
    ]

    useEffect(() => {
        const btn = buttonsRef.current[expandedIndex]
        if (btn) {
            const parent = btn.parentElement
            if (parent) {
                setIndicatorStyle({
                    left: btn.offsetLeft,
                    width: btn.offsetWidth,
                })
            }
        }
    }, [expandedIndex])

    const handleSelect = (index: number) => {
        if (index === expandedIndex) return
        setExpandedIndex(index)
    }

    const activeFeature = features[expandedIndex]

    return (
        <section id="journey" className="bg-background @container overflow-hidden py-24">
            <h2 className="sr-only">{t('title')}</h2>
            <div className="border-foreground/10 border-y border-dashed">
                <div className="mx-auto max-w-5xl px-4 sm:px-14">
                    <div className="relative flex">
                        <motion.div
                            aria-hidden
                            className="before:bg-foreground absolute -bottom-px h-px before:absolute before:inset-x-4 before:inset-y-0 before:rounded-full"
                            initial={false}
                            animate={{ left: indicatorStyle.left, width: indicatorStyle.width }}
                            transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                        />
                        {features.map((feature, index) => (
                            <button
                                key={feature.label}
                                ref={(el) => {
                                    buttonsRef.current[index] = el
                                }}
                                onClick={() => handleSelect(index)}
                                data-state={expandedIndex === index ? 'expanded' : 'collapsed'}
                                className="active:scale-98 group cursor-pointer px-4 duration-200">
                                <div className="flex items-center justify-center gap-3 py-4 duration-200">
                                    <feature.icon className={cn('size-4 shrink-0 transition-colors', expandedIndex === index ? 'text-foreground' : 'text-muted-foreground group-hover:text-foreground')} />
                                    <span className={cn('group-hover:text-foreground text-sm font-medium transition-colors', expandedIndex === index ? 'text-foreground' : 'text-muted-foreground')}>{feature.label}</span>
                                </div>
                            </button>
                        ))}
                    </div>
                </div>
            </div>
            <div className="mx-auto my-1 max-w-5xl px-2 sm:px-6">
                <div className="grid gap-6 md:grid-cols-2">
                    <div className="relative p-6 sm:p-12">
                        <div
                            aria-hidden
                            className="mask-y-from-80% border-foreground/10 pointer-events-none absolute -inset-x-1 -inset-y-56 border-x border-dashed"
                        />
                        <div className="flex h-full flex-col gap-12">
                            <div className="max-w-sm text-balance">
                                <h3 className="text-foreground text-4xl font-medium">{activeFeature.title}</h3>
                                <p className="text-muted-foreground my-6">{activeFeature.description}</p>

                                <Link href={activeFeature.ctaHref} className={buttonVariants({ variant: 'outline', size: 'sm' })}>{activeFeature.ctaLabel} <span className="border-l-foreground/50 ml-0.5 block size-0 border-y-4 border-l-4 border-y-transparent" /></Link>
                            </div>

                            <div className="mt-auto max-w-sm">{activeFeature.supportiveContent}</div>
                        </div>
                    </div>
                    <div className="relative h-fit">
                        <div
                            aria-hidden
                            className="mask-y-from-80% border-foreground/10 pointer-events-none absolute -inset-x-1 -inset-y-56 border-x border-dashed"
                        />

                        <div className="aspect-7/8 relative overflow-hidden rounded-xl">
                            <AnimatePresence
                                initial={false}
                                mode="popLayout">
                                <motion.div
                                    variants={{
                                        initial: { opacity: 0 },
                                        animate: { opacity: 1 },
                                        exit: { opacity: 0 },
                                    }}
                                    initial="initial"
                                    animate="animate"
                                    exit="exit"
                                    transition={{ duration: shouldReduceMotion ? 0 : 0.22, ease: 'easeOut' }}
                                    className="scale-80 -translate-x-0.5 sm:scale-85 sm:translate-x-0 relative z-10 flex h-full items-center justify-center"
                                    key={expandedIndex}>
                                    {activeFeature.illustration}
                                </motion.div>
                            </AnimatePresence>

                            <AnimatePresence
                                initial={false}
                                mode="popLayout">
                                <motion.div
                                    key={expandedIndex}
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    exit={{ opacity: 0 }}
                                    transition={{ duration: 0.5 }}
                                    className="absolute inset-0">
                                    <div className="dither absolute inset-0 opacity-65 dark:opacity-35">
                                        <Image
                                            src={activeFeature.image}
                                            alt=""
                                            fill
                                            sizes="(max-width: 767px) 100vw, 50vw"
                                            className="size-full object-cover"
                                        />
                                    </div>
                                    <Image
                                        src={activeFeature.image}
                                        alt=""
                                        fill
                                        sizes="(max-width: 767px) 100vw, 50vw"
                                        className="size-full object-cover opacity-65 dark:opacity-35"
                                    />
                                </motion.div>
                            </AnimatePresence>
                        </div>
                    </div>
                </div>
            </div>
            <div
                aria-hidden
                className="border-foreground/10 h-px border-t border-dashed"
            />
        </section>
    )
}
