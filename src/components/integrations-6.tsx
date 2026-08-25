import Image from 'next/image'
import Link from 'next/link'
import { FiveMCoachLogo } from '@/components/brand/FiveMCoachLogo'
import { cn } from '@/lib/utils'
import { buttonVariants } from '@/components/ui/button'
import { InfiniteSlider } from '@/components/ui/infinite-slider'

interface IntegrationLogo {
    name: string
    src: string
    invertDark?: boolean
}

const LOGO_ROWS: readonly (readonly IntegrationLogo[])[] = [
    [
        { name: 'QBCore', src: '/logos/brands/qbcore-mark.webp' },
        { name: 'Qbox', src: '/logos/brands/qbox-logo.webp' },
        { name: 'ESX', src: '/logos/brands/esx-black.webp', invertDark: true },
        { name: 'FiveM', src: '/logos/brands/fivem.png' },
        { name: 'FiveForge', src: '/logos/brands/fiveforge.svg' },
        { name: 'ox', src: '/logos/tools/ox.webp' },
    ],
    [
        { name: 'Claude', src: '/logos/tools/claude.webp' },
        { name: 'Codex', src: '/logos/tools/chatgpt.webp' },
        { name: 'DeepSeek', src: '/logos/tools/deepseek.svg' },
        { name: 'Hermes AI', src: '/logos/tools/nous-hermes.png' },
        { name: 'Qwen', src: '/logos/tools/qwen.jpg' },
        { name: 'GitHub', src: '/logos/tools/github.svg', invertDark: true },
    ],
    [
        { name: 'OVHcloud', src: '/logos/tools/ovhcloud.webp' },
        { name: 'Zap Hosting', src: '/logos/tools/zap.webp' },
        { name: 'FiveGuard', src: '/logos/tools/fiveguard.webp' },
        { name: 'ZeroTrust', src: '/logos/brands/zerotrust.webp' },
        { name: 'Tebex', src: '/logos/brands/tebex.svg', invertDark: true },
        { name: 'Discord', src: '/logos/brands/discord.svg' },
    ],
]

interface IntegrationsSectionProps {
    id: string
    headingId: string
    heading: string
    body: string
    buttonLabel: string
    buttonHref: string
    disclaimer: string
    onButtonClick?: () => void
}

export default function IntegrationsSection({ id, headingId, heading, body, buttonLabel, buttonHref, disclaimer, onButtonClick }: IntegrationsSectionProps) {
    return (
        <section id={id} aria-labelledby={headingId} className="bg-background py-24">
            <div className="perspective-dramatic group mx-auto max-w-5xl px-6">
                <div className="rotate-x-6 hover:rotate-x-0 mask-radial-from-70% mask-radial-[50%_90%] group relative mx-auto max-w-2xl scale-y-90 items-center justify-between space-y-6 from-transparent pb-1 transition-transform duration-1000 hover:scale-y-100">
                    <div className="mask-radial-to-55% bg-size-[16px_16px] absolute inset-0 bg-[radial-gradient(var(--color-foreground)_1px,transparent_1px)] opacity-25" />
                    {LOGO_ROWS.map((row, rowIndex) => (
                        <InfiniteSlider key={rowIndex} gap={56} speed={rowIndex === 2 ? 15 : 20} speedOnHover={10} reverse={rowIndex === 1}>
                            {row.map((logo) => (
                                <IntegrationCard key={logo.name}>
                                    <Image src={logo.src} alt="" width={36} height={36} className={cn('size-9 object-contain', logo.invertDark && 'dark:invert')} />
                                </IntegrationCard>
                            ))}
                        </InfiniteSlider>
                    ))}
                    <div className="absolute inset-0 m-auto flex size-fit -translate-y-3.5 justify-center gap-2">
                        <IntegrationCard className="relative size-24 rounded-2xl border border-white/20 bg-zinc-700/50 shadow-xl shadow-black/20 ring-1 ring-black/50 backdrop-blur-lg" isCenter>
                            <FiveMCoachLogo variant="mark" className="h-12 w-12" decorative />
                        </IntegrationCard>
                    </div>
                </div>
                <div className="mx-auto mt-12 max-w-xl text-center">
                    <h2 id={headingId} className="text-balance text-3xl font-semibold md:text-5xl">{heading}</h2>
                    <p className="text-muted-foreground mb-6 mt-4 text-balance">{body}</p>
                    <Link href={buttonHref} onClick={onButtonClick} className={buttonVariants({ size: 'sm', variant: 'outline' })}>{buttonLabel}</Link>
                    <p className="text-muted-foreground/75 mx-auto mt-4 max-w-lg text-[10px] leading-relaxed">{disclaimer}</p>
                </div>
            </div>
        </section>
    )
}

function IntegrationCard({ children, className, isCenter = false }: { children: React.ReactNode; className?: string; isCenter?: boolean }) {
    return (
        <div aria-hidden className={cn('bg-card relative z-20 flex size-20 rounded-xl border', className)}>
            <div className={cn('m-auto size-fit *:size-8', isCenter && '*:size-12')}>{children}</div>
        </div>
    )
}
