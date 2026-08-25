import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { HERO_TESTIMONIAL } from '@/data/testimonials'
import { cn } from '@/lib/utils'

export default function HowItWorksSeven() {
    const t = useTranslations('landingV3.supportLevels')

    return (
        <section id="help-levels" className="bg-background @container py-24">
            <div className="mx-auto w-full max-w-5xl px-6 xl:px-0">
                <div className="@4xl:text-left text-center">
                    <h2 className="text-foreground text-3xl font-semibold">{t('title')}</h2>
                    <p className="text-muted-foreground mt-4 text-balance text-lg">
                        {t.rich('body', { highlight: (chunks) => <span className="text-foreground">{chunks}</span> })}
                    </p>
                </div>
                <div className="@max-4xl:max-w-sm relative mx-auto mt-12">
                    <PlusDecorator className="-translate-[calc(50%-0.5px)]" />
                    <PlusDecorator className="right-0 -translate-y-[calc(50%-0.5px)] translate-x-[calc(50%-0.5px)]" />
                    <PlusDecorator className="bottom-0 right-0 translate-x-[calc(50%-0.5px)] translate-y-[calc(50%-0.5px)]" />
                    <PlusDecorator className="bottom-0 -translate-x-[calc(50%-0.5px)] translate-y-[calc(50%-0.5px)]" />
                    <div className="@4xl:grid-cols-3 @4xl:divide-x @max-4xl:divide-y grid overflow-hidden border [--color-border:color-mix(in_oklab,var(--color-foreground)10%,transparent)] [--color-card:color-mix(in_oklab,var(--color-muted)15%,var(--color-background))] *:p-8">
                        <div className="row-span-2 grid grid-rows-subgrid gap-8">
                            <div
                                aria-hidden
                                className="relative flex flex-col justify-end">
                                <Counter number={1} />
                                <CampaignIllustration />
                            </div>
                            <div>
                                <h3 className="text-foreground font-semibold">{t('membership.title')}</h3>
                                <p className="text-muted-foreground mt-2">{t('membership.body')}</p>
                            </div>
                        </div>
                        <div className="row-span-2 grid grid-rows-subgrid gap-8">
                            <div
                                aria-hidden
                                className="relative flex flex-col justify-center gap-6">
                                <Counter number={2} />
                                <div className="relative">
                                    <div className="bg-linear-to-br/increasing not-dark:opacity-50 from-primary absolute inset-1/3 m-auto aspect-video rounded-full to-indigo-500 blur-3xl"></div>
                                    <div className="mask-y-from-55% not-dark:opacity-50 mask-r-from-55% absolute bottom-0 left-0 right-0 top-0 bg-[linear-gradient(to_right,#4f4f4f2e_1px,transparent_1px),linear-gradient(to_bottom,#4f4f4f2e_1px,transparent_1px)] bg-[size:2px_2px]"></div>
                                    <PollIllustration />
                                </div>
                            </div>

                            <div>
                                <h3 className="text-foreground font-semibold">{t('vip.title')}</h3>
                                <p className="text-muted-foreground mt-2">{t('vip.body')}</p>
                            </div>
                        </div>
                        <div className="row-span-2 grid grid-rows-subgrid gap-8">
                            <div
                                aria-hidden
                                className="relative flex flex-col justify-center">
                                <Counter number={3} />
                                <MemoryUsageIllustration />
                            </div>

                            <div className="@4xl:mt-0 mt-8">
                                <h3 className="text-foreground font-semibold">{t('enterprise.title')}</h3>
                                <p className="text-muted-foreground mt-2">{t('enterprise.body')}</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    )
}

const PlusDecorator = ({ className }: { className?: string }) => (
    <div
        aria-hidden
        className={cn('mask-radial-from-15% before:bg-foreground/25 after:bg-foreground/25 absolute size-3 before:absolute before:inset-0 before:m-auto before:h-px after:absolute after:inset-0 after:m-auto after:w-px', className)}
    />
)

const Counter = ({ number }: { number: number }) => <div className="text-foreground mask-y-from-55% mask-x-from-55% @4xl:absolute top-0 flex size-6 -translate-x-1/3 -translate-y-1/2 items-center justify-center overflow-hidden rounded-full font-mono text-sm before:absolute before:inset-0 before:bg-[repeating-linear-gradient(-45deg,var(--color-foreground),var(--color-foreground)_0.5px,transparent_0.5px,transparent_3px)] before:opacity-35">{number}</div>

const CampaignIllustration = () => {
    const t = useTranslations('landingV3.supportLevels')

    return <div
        aria-hidden
        className="before:bg-background before:z-1 mask-b-from-65% before:bg-card after:bg-card before:border-foreground/10 after:border-foreground/5 group relative -mx-4 px-4 pt-6 before:absolute before:inset-x-6 before:bottom-0 before:top-4 before:rounded-2xl before:border after:absolute after:inset-x-8 after:bottom-0 after:top-2 after:rounded-2xl after:border after:opacity-75">
        <div className="bg-illustration ring-border-illustration relative z-10 rounded-2xl border border-transparent p-4 pb-10 text-xs shadow-lg ring duration-300">
            <div className="mb-0.5 text-sm font-semibold">{t('scene.learningPath')}</div>
            <div className="mb-4 flex gap-2 text-sm">
                <span>{t('scene.foundations')}</span>
                <span className="text-muted-foreground">{t('membership.title')}</span>
            </div>
            <div className="@md:grid-cols-2 mb-4 grid gap-2">
                <div className="bg-illustration ring-border-illustration shadow-black/6.5 flex gap-2 rounded-md p-2 shadow ring-1">
                    <div className="bg-primary w-1 rounded-full"></div>

                    <div>
                        <div className="text-sm font-medium">{t('scene.courseAccess')}</div>
                        <div className="text-muted-foreground line-clamp-1">{t('scene.lessons')}</div>
                    </div>
                </div>
                <div className="bg-illustration ring-border-illustration shadow-black/6.5 flex gap-2 rounded-md p-2 shadow ring-1">
                    <div className="bg-primary w-1 rounded-full"></div>

                    <div>
                        <div className="text-sm font-medium">{t('scene.community')}</div>
                        <div className="text-muted-foreground line-clamp-1">{t('scene.builders')}</div>
                    </div>
                </div>
            </div>

            <p>
                {t.rich('scene.connected', { highlight: (chunks) => <span className="text-primary font-medium">{chunks}</span> })}
            </p>
        </div>
    </div>
}

const MemoryUsageIllustration = () => {
    const t = useTranslations('landingV3.supportLevels.scene')

    return <div
        aria-hidden
        className="mask-r-from-55% mask-l-from-85% -mx-8 -mb-8 flex flex-col justify-end border-b px-8 pb-8 pt-4">
        <div className="space-y-2.5">
            <span className="text-foreground block text-sm font-medium">{t('implementationScope')}</span>
            <div className="flex justify-between text-sm">
                <span className="text-muted-foreground text-sm">{t('scopeAccessDelivery')}</span>
                <span className="text-foreground">{t('defined')}</span>
            </div>
            <div className="before:bg-linear-to-r before:z-1 bg-foreground/5 after:bg-linear-to-r after:blur-xs before:from-foreground relative my-1.5 h-1.5 rounded-full before:absolute before:inset-0 before:w-full before:rounded-full before:to-indigo-400 after:absolute after:inset-0 after:w-full after:from-white after:to-indigo-400 after:opacity-50 dark:before:from-white" />
        </div>
    </div>
}

const PollIllustration = () => {
    const t = useTranslations('landingV3.supportLevels.scene')

    return (
        <div
            aria-hidden
            className="relative w-3/4 select-none">
            <div className="relative w-full space-y-2 py-4">
                <div className="bg-size-[1px_4px] absolute inset-y-0 left-0 w-px bg-[linear-gradient(180deg,var(--color-foreground)_1px,transparent_1px)] bg-repeat-y opacity-15"></div>

                <div className="pl-5">
                    <div className="text-foreground before:border-muted-foreground before:bg-background before:ring-background relative mt-0.5 inline-flex items-center gap-2 text-sm font-medium before:absolute before:inset-y-0 before:left-[-22px] before:my-auto before:size-[5px] before:rounded-full before:border before:ring">
                        <div className="text-muted-foreground text-xs">{t('sessionTime')}</div>
                        {t('sessionStarted')}
                    </div>
                </div>
                <div className="ring-border-illustration bg-illustration shadow-black/6.5 relative -mx-5 flex rounded-xl border border-transparent p-2 text-xs shadow-md ring-1 dark:bg-white/5 dark:backdrop-blur">
                    <div className="before:border-primary before:bg-background before:ring-background relative ml-7 mt-0.5 inline-flex items-center gap-2 text-sm font-medium before:absolute before:inset-y-0 before:left-[-19px] before:my-auto before:size-[5px] before:rounded-full before:border before:ring">
                        <div className="flex items-center -space-x-2">
                            {[
                                { src: '/brand/fivemcoach/mark-dark.png', alt: '' },
                                { src: HERO_TESTIMONIAL.avatar, alt: '' },
                            ].map((avatar, index) => (
                                <div
                                    key={index}
                                    className="bg-illustration border-border-illustration size-6 rounded-full border p-0.5 shadow shadow-zinc-950/5 *:rounded-full">
                                    <Image
                                        src={avatar.src}
                                        className="aspect-square rounded-[calc(var(--avatar-radius)-2px)] object-cover"
                                        alt={avatar.alt}
                                        width="40"
                                        height="40"
                                    />
                                </div>
                            ))}
                        </div>
                        {t('membersJoined')}
                    </div>
                </div>
                <div className="pl-5">
                    <div className="text-foreground before:border-muted-foreground before:bg-background before:ring-background relative mt-0.5 inline-flex items-center gap-2 text-sm font-medium before:absolute before:inset-y-0 before:left-[-22px] before:my-auto before:size-[5px] before:rounded-full before:border before:ring">
                        <div className="text-muted-foreground text-xs">{t('feedbackTime')}</div>
                        {t('feedbackDelivered')}
                    </div>
                </div>
            </div>
        </div>
    )
}
