import { HERO_TESTIMONIAL } from '@/data/testimonials'
import { useTranslations } from 'next-intl'

export default function StatsSix() {
    const t = useTranslations('landingV3.immediateProof')

    return (
        <section
            id="immediate-proof"
            className="bg-background py-16 md:py-24"
            aria-label={t('aria')}>
            <div className="mx-auto max-w-5xl px-6">
                <div className="grid gap-6 sm:grid-cols-2 md:gap-12 lg:gap-24">
                    <div>
                        <p className="text-muted-foreground text-lg">{t('body')}</p>
                        <div className="mb-12 mt-6 grid grid-cols-2 gap-2 divide-x md:mb-0">
                            <div className="space-y-2">
                                <div className="bg-linear-to-b from-foreground to-muted-foreground bg-clip-text text-4xl font-bold text-transparent">{t('pathsValue')}</div>
                                <p className="text-muted-foreground text-sm">{t('pathsLabel')}</p>
                            </div>
                            <div className="space-y-2 pl-6">
                                <div className="bg-linear-to-b from-foreground to-muted-foreground bg-clip-text text-4xl font-bold text-transparent">{t('levelsValue')}</div>
                                <p className="text-muted-foreground text-sm">{t('levelsLabel')}</p>
                            </div>
                        </div>
                    </div>
                    <div className="relative">
                        <div data-evidence-id={HERO_TESTIMONIAL.evidenceId} className="before:bg-primary relative max-w-xl space-y-6 pl-6 before:absolute before:inset-y-0 before:left-0 before:w-1 before:rounded-full">
                            {/* Registry fidelity: fixed-size SVG wordmark does not need Next image processing. */}
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                                className="h-5 w-fit"
                                src="/brand/fivemcoach/wordmark-light.svg"
                                alt="FiveMCoach"
                                height="20"
                                width="auto"
                            />
                            <p className="text-foreground">&ldquo;{HERO_TESTIMONIAL.quote}&rdquo;</p>

                            <div className="flex gap-2">
                                <strong className="block font-medium">{HERO_TESTIMONIAL.name}</strong>
                                <span className="text-muted-foreground">· {HERO_TESTIMONIAL.role}</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    )
}
