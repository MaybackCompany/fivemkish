'use client'

import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { localizedPath } from '@/lib/member-navigation'

export default function CallToActionThree() {
    const t = useTranslations('landingV3.final')
    const locale = useLocale()

    return (
        <section className="bg-background py-14 md:py-24" aria-labelledby="landing-final-cta-title">
            <div className="mx-auto max-w-5xl px-6">
                <div className="mx-auto max-w-2xl text-center">
                    <p className="text-primary font-mono text-[10px] font-semibold uppercase tracking-[0.12em]">{t('eyebrow')}</p>
                    <h2 id="landing-final-cta-title" className="text-foreground mt-3 text-balance text-4xl font-semibold md:text-5xl">{t('title')}</h2>
                    <p className="text-muted-foreground mx-auto mt-4 max-w-xl text-balance">{t('body')}</p>

                    <div className="mt-7 flex flex-col items-center justify-center gap-4 sm:flex-row">
                        <Link
                            href={localizedPath(locale, '/checkup')}
                            className="lv3-button lv3-button--primary cta-chromatic h-11 rounded-full px-6 text-sm">
                            {t('primary')}
                        </Link>
                        <a href="#pricing" className="text-muted-foreground hover:text-foreground py-2 text-sm font-medium underline-offset-4 hover:underline">
                            {t('secondary')}
                        </a>
                    </div>

                    <p className="text-muted-foreground mt-4 text-sm">{t('micro')}</p>
                </div>
            </div>
        </section>
    )
}
