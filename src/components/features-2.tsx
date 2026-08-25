'use client'

import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { BookOpenCheck, ClipboardCheck, Link } from '@/components/icons'

export default function FeaturesSection() {
    const t = useTranslations('landingV3.method')

    return (
        <section
            id="method"
            className="bg-background @container py-24"
            aria-labelledby="method-title">
            <div className="mx-auto w-full max-w-5xl px-6">
                <div className="mx-auto mb-12 max-w-2xl text-center">
                    <p className="text-primary font-mono text-[10px] font-semibold uppercase tracking-[0.12em]">{t('eyebrow')}</p>
                    <h2 id="method-title" className="text-foreground mt-3 text-balance text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">{t('title')}</h2>
                    <p className="text-muted-foreground mt-4 text-balance text-base leading-relaxed">{t('body')}</p>
                </div>
                <div className="ring-border @4xl:grid-cols-2 @max-4xl:divide-y @4xl:divide-x bg-card/50 relative grid overflow-hidden rounded-2xl border border-transparent shadow-md shadow-black/5 ring-1">
                    <div className="row-span-2 grid grid-rows-subgrid gap-8 p-8">
                        <div className="mx-auto max-w-xs self-center">
                            <MessageIllustration />
                        </div>
                        <div className="mx-auto max-w-sm text-center">
                            <h3 className="text-balance font-semibold">{t('choose.title')}</h3>
                            <p className="text-muted-foreground mt-3 text-balance">{t('choose.body')}</p>
                        </div>
                    </div>
                    <div className="row-span-2 grid grid-rows-subgrid gap-8 p-8">
                        <div className="@4xl:px-8 mx-auto max-w-sm">
                            <IntegrationsIllustration />
                        </div>
                        <div className="relative z-10 mx-auto max-w-sm text-center">
                            <h3 className="text-balance font-semibold">{t('apply.title')}</h3>
                            <p className="text-muted-foreground mt-3 text-balance">{t('apply.body')}</p>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    )
}

const MessageIllustration = () => {
    const t = useTranslations('landingV3.method.scene')

    return <div aria-hidden>
        <div className="flex items-center gap-2">
            <Image
                src="/brand/fivemcoach/mark-dark.png"
                className="size-4 rounded-full"
                alt=""
                loading="lazy"
                width="46"
                height="46"
            />
            <span className="text-sm">{t('coach')}</span>
        </div>

        <div className="bg-illustration ring-border-illustration mt-2 w-fit rounded-2xl rounded-tl border border-transparent p-3 text-sm shadow shadow-black/10 ring-1">
            {t.rich('message', { highlight: (chunks) => <span className="text-primary">{chunks}</span> })}
        </div>
    </div>
}

const IntegrationsIllustration = () => {
    const t = useTranslations('landingV3.method.scene')

    return <div
        aria-hidden
        className="bg-foreground/5 group rounded-2xl">
        <div className="flex items-center gap-1.5 px-6 py-2.5 text-sm font-medium">
            <Link className="size-3.5 opacity-50" />
            {t('nextActions')}
        </div>
        <div className="relative">
            <div className="absolute inset-0 scale-100 opacity-100 blur-lg transition-all duration-300">
                <div className="bg-primary/20 absolute inset-x-8 bottom-0 top-12 -translate-y-3 rounded-full"></div>
            </div>
            <div className="bg-card ring-foreground/10 relative overflow-hidden rounded-2xl border border-transparent px-6 py-3 shadow-md shadow-black/5 ring-1">
                <Integration
                    icon={<BookOpenCheck />}
                    name={t('build')}
                    description={t('buildBody')}
                    step="01"
                />
                <Integration
                    icon={<ClipboardCheck />}
                    name={t('validate')}
                    description={t('validateBody')}
                    step="02"
                />
            </div>
        </div>
    </div>
}

const Integration = ({ icon, name, description, step }: { icon: React.ReactNode; name: string; description: string; step: string }) => {
    return (
        <div className="grid grid-cols-[auto_1fr_auto] items-center gap-3 border-b border-dashed py-3 last:border-b-0">
            <div className="bg-primary/10 text-primary border-primary/15 flex size-12 items-center justify-center rounded-lg border *:size-5">{icon}</div>
            <div className="space-y-0.5">
                <h3 className="text-sm font-medium">{name}</h3>
                <p className="text-muted-foreground line-clamp-1 text-sm">{description}</p>
            </div>
            <span className="text-primary border-primary/20 bg-primary/5 grid size-8 place-items-center rounded-full border font-mono text-[10px] font-semibold">{step}</span>
        </div>
    )
}
