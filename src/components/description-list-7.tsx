import { Clock4, Cloud, MessagesSquare, MousePointer2, Puzzle, ShieldCheck } from '@/components/icons'
import { useTranslations } from 'next-intl'

const ITEMS = [
    [ShieldCheck, 'operator'],
    [Cloud, 'billing'],
    [MessagesSquare, 'support'],
    [MousePointer2, 'implementation'],
    [Clock4, 'ai'],
    [Puzzle, 'outcomes'],
] as const

export default function DescriptionListSeven() {
    const t = useTranslations('landingV3.trust')

    return (
        <section
            id="trust"
            className="bg-background py-16 md:py-32"
            aria-label={t('aria')}>
            <div className="mx-auto max-w-5xl px-6">
                <div className="@container">
                    <dl className="@md:grid-cols-2 @2xl:grid-cols-3 @2xl:gap-12 grid gap-6 *:space-y-2 *:text-balance *:text-center *:text-sm">
                        {ITEMS.map(([Icon, key], index) => (
                            <div key={key}>
                                <TrustIcon Icon={Icon} variant={index} />
                                <dt className="text-foreground mt-4 font-medium">{t(`items.${key}.title`)}</dt>
                                <dd className="text-muted-foreground">{t(`items.${key}.body`)}</dd>
                            </div>
                        ))}
                    </dl>
                </div>
            </div>
        </section>
    )
}

function TrustIcon({ Icon, variant }: { Icon: typeof ShieldCheck; variant: number }) {
    if (variant === 0) {
        return (
            <div aria-hidden className="relative mx-auto flex size-12 items-center justify-center">
                <Icon className="z-1 stroke-foreground/10 drop-shadow-emerald-500/15 fill-illustration *:nth-2:stroke-primary relative size-6 drop-shadow-md" strokeWidth={1} />
                <Icon className="absolute inset-0 m-auto size-8 opacity-15" strokeWidth={0.5} />
                <Icon className="absolute inset-0 m-auto size-10 opacity-10" strokeWidth={0.25} />
            </div>
        )
    }

    if (variant === 2) {
        return (
            <div aria-hidden className="relative mx-auto flex size-12 items-center justify-center">
                <Icon className="z-1 stroke-foreground/10 *:first:fill-illustration relative size-8 *:first:drop-shadow-md" strokeWidth={0.5} />
            </div>
        )
    }

    if (variant === 3) {
        return (
            <div aria-hidden className="relative mx-auto flex size-12 items-center justify-center">
                <div className="border-border/50 mask-r-from-35% mask-r-to-75% absolute inset-1 rotate-45 rounded-full border before:absolute before:inset-1 before:rounded-full before:border" />
                <Icon className="fill-illustration stroke-foreground/15 size-5 drop-shadow" strokeWidth={0.5} />
            </div>
        )
    }

    if (variant === 4) {
        return (
            <div aria-hidden className="relative mx-auto flex size-12 items-center justify-center">
                <div className="border-border/50 absolute inset-1 rounded-full border before:absolute before:inset-1 before:rounded-full before:border" />
                <Icon strokeWidth={0.5} className="fill-illustration *:not-nth-2:stroke-foreground/50 *:nth-2:stroke-2 *:nth-2:stroke-primary size-6 drop-shadow" />
            </div>
        )
    }

    if (variant === 5) {
        return (
            <div aria-hidden className="relative mx-auto flex size-12 items-center justify-center">
                <div className="border-border/50 absolute inset-2 border before:absolute before:-inset-x-1 before:inset-y-0 before:border-x" />
                <Icon className="z-1 stroke-foreground/10 drop-shadow-purple-500/15 fill-illustration relative size-6 drop-shadow-md" strokeWidth={1} />
            </div>
        )
    }

    return (
        <div aria-hidden className="relative mx-auto flex size-12 items-center justify-center">
            <Icon className="z-1 stroke-foreground/10 drop-shadow-blue-500/15 fill-illustration relative size-6 drop-shadow-md" strokeWidth={1} />
            <Icon className="absolute inset-0 m-auto size-8 opacity-15" strokeWidth={0.5} />
            <Icon className="absolute inset-0 m-auto size-10 opacity-10" strokeWidth={0.25} />
        </div>
    )
}
