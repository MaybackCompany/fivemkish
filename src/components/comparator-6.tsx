'use client'

import { formatOfferPrice, offerPlan, type OfferV3BillingPeriod } from '@/components/landing-v3/offer-v3'
import { BookOpen, HeartPulse, Wrench } from '@/components/icons'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { useMedia } from '@/hooks/use-media'
import { trackEvent } from '@/lib/analytics'
import { localizedPath } from '@/lib/member-navigation'
import { cn } from '@/lib/utils'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { useState, type ReactNode } from 'react'

const plans = ['membership', 'vip', 'enterprise'] as const
const actionClass = 'inline-flex h-8 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-md px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring'
const primaryActionClass = 'border-[0.5px] border-white/10 bg-primary text-primary-foreground shadow-md shadow-black/15 ring-1 ring-(--ring-color) [--ring-color:color-mix(in_oklab,black_15%,var(--color-primary))] hover:bg-primary/90'
const outlineActionClass = 'border border-transparent bg-card shadow-sm shadow-black/15 ring-1 ring-foreground/10 duration-200 hover:bg-muted/50 dark:ring-foreground/15'

type Plan = (typeof plans)[number]
type Feature = { name: string; description?: string; plans: Record<Plan, '' | string> }
type Category = { name: string; icon?: ReactNode; features: Feature[] }

export default function ComparatorSix({ period }: { period: OfferV3BillingPeriod }) {
    const [activePlan, setActivePlan] = useState<Plan>('membership')
    const isMedium = useMedia('(min-width: 768px)')
    const locale = useLocale()
    const t = useTranslations('landingV3.pricing')
    const included = t('comparison.included')
    const membership = offerPlan('membership')
    const vip = offerPlan('vip')
    const enterprise = offerPlan('enterprise')

    const categories: Category[] = [
        {
            name: t('comparison.learn'),
            icon: <BookOpen />,
            features: [
                { name: t('plans.membership.benefits.paths'), plans: { membership: included, vip: included, enterprise: '' } },
                { name: t('plans.membership.benefits.playbooks'), plans: { membership: included, vip: included, enterprise: '' } },
                { name: t('plans.membership.benefits.learning'), plans: { membership: included, vip: included, enterprise: '' } },
                { name: t('plans.membership.benefits.community'), plans: { membership: included, vip: included, enterprise: '' } },
            ],
        },
        {
            name: t('comparison.decide'),
            icon: <HeartPulse />,
            features: [
                { name: t('plans.membership.benefits.support'), plans: { membership: included, vip: included, enterprise: '' } },
                { name: t('plans.vip.benefits.onboarding'), plans: { membership: '', vip: included, enterprise: '' } },
                { name: t('plans.vip.benefits.roadmap'), plans: { membership: '', vip: included, enterprise: '' } },
                { name: t('plans.vip.benefits.calls'), plans: { membership: '', vip: included, enterprise: '' } },
            ],
        },
        {
            name: t('comparison.implement'),
            icon: <Wrench />,
            features: [
                { name: t('plans.enterprise.eyebrow'), description: t('plans.enterprise.boundaries.scope'), plans: { membership: '', vip: '', enterprise: t('comparison.custom') } },
                { name: t('plans.enterprise.benefits.tebexWebsite'), plans: { membership: '', vip: '', enterprise: included } },
                { name: t('plans.enterprise.benefits.fivemServer'), plans: { membership: '', vip: '', enterprise: included } },
                { name: t('plans.enterprise.benefits.scriptCreation'), plans: { membership: '', vip: '', enterprise: included } },
            ],
        },
    ]

    const prices: Record<Plan, string> = {
        membership: `${formatOfferPrice(membership.prices[period]!.amountMinor!, locale)} ${t(period === 'monthly' ? 'perMonth' : 'perYear')}`,
        vip: `${formatOfferPrice(vip.prices[period]!.amountMinor!, locale)} ${t(period === 'monthly' ? 'perMonth' : 'perYear')}`,
        enterprise: t('comparison.custom'),
    }

    const actions: Record<Plan, ReactNode> = {
        membership: <Link className={cn(actionClass, outlineActionClass)} href={localizedPath(locale, membership.previewDestination[period]!)} onClick={() => trackEvent('landing_v3_comparison_cta_click', { offer: 'membership', billing_period: period })}>{t(`ctas.${period}`)}</Link>,
        vip: <Link className={cn(actionClass, primaryActionClass)} href={localizedPath(locale, vip.previewDestination[period]!)} onClick={() => trackEvent('landing_v3_comparison_cta_click', { offer: 'vip', billing_period: period })}>{t('ctas.vip')}</Link>,
        enterprise: <Link className={cn(actionClass, outlineActionClass)} href={localizedPath(locale, enterprise.previewDestination.custom!)} onClick={() => trackEvent('landing_v3_comparison_cta_click', { offer: 'enterprise', billing_period: 'custom' })}>{t('plans.enterprise.cta')}</Link>,
    }

    return (
        <section className="bg-background md:pt-18 pb-16 md:pb-24" aria-label={t('comparison.caption')}>
            <div className="mx-auto max-w-5xl md:px-6">
                {!isMedium && (
                    <div className="bg-background sticky top-0 z-10 flex justify-between gap-4 border-b px-5 py-3">
                        <div className="flex justify-center" role="tablist" aria-label={t('comparison.caption')}>
                            {plans.map((plan) => (
                                <button key={plan} id={`comparison-tab-${plan}`} type="button" role="tab" aria-controls="comparison-mobile-panel" aria-selected={activePlan === plan} onClick={() => setActivePlan(plan)} className="text-muted-foreground group min-h-11 max-md:px-1 md:block md:py-1">
                                    <span className={cn('flex w-fit items-center gap-2 rounded-md px-4 py-1.5 text-sm transition-colors [&>svg]:size-4', activePlan === plan ? 'bg-card ring-border text-primary font-medium shadow-sm ring-1' : 'hover:text-foreground group-hover:bg-foreground/5')}>{offerPlan(plan).publicName}</span>
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                <div className="before:bg-background/50 before:mask-b-from-70% md:z-9 gap-5 px-6 pb-6 pt-6 before:absolute before:inset-0 before:backdrop-blur-sm max-md:before:hidden md:sticky md:top-0 md:grid md:grid-cols-3 md:px-0 md:pb-12">
                    {isMedium ? plans.map((plan) => (
                        <div key={plan} className="bg-card ring-border shadow-black/6.5 relative z-10 flex flex-wrap items-end justify-between gap-2 rounded-xl p-4 shadow ring-1">
                            <div><h3 className="font-medium">{offerPlan(plan).publicName}</h3><div className="text-muted-foreground mt-0.5 text-sm">{prices[plan]}</div></div>
                            {actions[plan]}
                        </div>
                    )) : (
                        <div id="comparison-mobile-panel" className="flex flex-col" role="tabpanel" aria-labelledby={`comparison-tab-${activePlan}`}><h3 className="font-medium">{offerPlan(activePlan).publicName}</h3><div className="text-muted-foreground mb-4 mt-0.5 text-sm">{prices[activePlan]}</div>{actions[activePlan]}</div>
                    )}
                </div>

                <div className="space-y-12">
                    {categories.map((category) => (
                        <div key={category.name}>
                            <div className="relative flex h-16 flex-col justify-center px-6 md:px-4"><h3 className="[&>svg]:size-4.5 flex items-center gap-2 text-lg font-medium">{category.icon}{category.name}</h3></div>
                            {category.features.map((feature) => <div key={feature.name} className="grid gap-3 border-t last:border-b md:grid-cols-3">{isMedium ? plans.map((plan) => <FeatureCell key={plan} feature={feature} plan={plan} />) : <FeatureCell feature={feature} plan={activePlan} />}</div>)}
                        </div>
                    ))}
                </div>
            </div>
        </section>
    )
}

function FeatureCell({ feature, plan }: { feature: Feature; plan: Plan }) {
    const available = feature.plans[plan] !== ''
    return (
        <div className="flex h-14 items-center gap-2 px-6 md:px-4">
            <span aria-hidden className="size-4.5 flex items-center justify-center">{available ? <CheckIcon /> : <span className="bg-foreground/50 block size-1.5 rounded-full opacity-50" />}</span>
            <div className={cn('flex min-w-0 items-center gap-1.5', !available && 'opacity-50')}>{feature.plans[plan]} {feature.description && available ? <FeatureDescription feature={feature} /> : <span className="line-clamp-1">{feature.name}</span>}</div>
        </div>
    )
}

const CheckIcon = () => <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 512 512" className="size-3" aria-hidden="true"><path fill="currentColor" d="M17.47 250.9C88.82 328.1 158 397.6 224.5 485.5c72.3-143.8 146.3-288.1 268.4-444.37L460 26.06C356.9 135.4 276.8 238.9 207.2 361.9c-48.4-43.6-126.62-105.3-174.38-137z" /></svg>

const FeatureDescription = ({ feature }: { feature: Feature }) => <TooltipProvider><Tooltip><TooltipTrigger className="px-0 text-left"><span className="line-clamp-1 cursor-help underline decoration-dotted underline-offset-2 opacity-50">{feature.name}</span></TooltipTrigger><TooltipContent className="max-w-56 border border-transparent bg-card text-sm text-foreground shadow-md shadow-black/10 ring-1 ring-foreground/10">{feature.description}</TooltipContent></Tooltip></TooltipProvider>
