'use client'

import Image from 'next/image'
import { Search } from '@/components/icons'
import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { usePrefersReducedMotion } from '@/lib/use-prefers-reduced-motion'

type Result = {
    title: string
    filename: string
    badge: string
    image: string
    imageSurface: string
}

export const AiSearch2Illustration = () => {
    const shouldReduceMotion = usePrefersReducedMotion()
    const [mounted, setMounted] = useState(false)
    const motionReady = mounted && !shouldReduceMotion

    useEffect(() => setMounted(true), [])
    const results: Result[] = [
        {
            title: 'Qbox + ox_inventory migration checklist',
            filename: 'Qbox + ox_inventory',
            badge: '/logos/tools/ox.webp',
            image: '/logos/brands/qbox-logo.webp',
            imageSurface: 'bg-white',
        },
        {
            title: 'Fix QBCore resource startup order',
            filename: 'FiveM resource order',
            badge: '/logos/tools/fivem.svg',
            image: '/logos/brands/qbcore-mark.webp',
            imageSurface: 'bg-black',
        },
        {
            title: 'Ask a FiveMCoach expert',
            filename: 'FiveMCoach guidance',
            badge: '/logos/tools/fivem.svg',
            image: '/brand/fivemcoach/mark-dark.png',
            imageSurface: 'bg-white',
        },
    ]

    return (
        <div
            aria-hidden
            className="min-w-md relative">
            <div className="perspective-dramatic flex flex-col gap-4">
                <div key={motionReady ? 'animated' : 'static'} className="rotate-x-3 -rotate-4 rotate-z-6 space-y-3 pl-6 pt-1">
                    <div className="bg-card ring-border-illustration shadow-black/12 rounded-2xl p-2 shadow-lg ring-1">
                        <motion.div
                            initial={motionReady ? { opacity: 0, y: 8, scale: 0.96 } : false}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            transition={motionReady ? { type: 'spring', stiffness: 300, damping: 30, mass: 0.82, delay: 0.18 } : { duration: 0 }}
                            className="flex items-center gap-2 p-4">
                            <Search className="size-4" />
                            <motion.span
                                initial={motionReady ? { clipPath: 'inset(0 100% 0 0)' } : false}
                                animate={{ clipPath: 'inset(0 0% 0 0)' }}
                                transition={motionReady ? { duration: 0.9, delay: 0.5, ease: 'easeOut' } : { duration: 0 }}>
                                Qbox / ox_inventory conflict
                            </motion.span>
                        </motion.div>
                        <motion.div
                            initial={motionReady ? { opacity: 0, y: 10, scale: 0.97 } : false}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            transition={motionReady ? { type: 'spring', stiffness: 280, damping: 30, mass: 0.82, delay: 1.45 } : { duration: 0 }}
                            className="bg-illustration ring-border-illustration shadow-black/10 divide-y rounded-2xl shadow ring-1">
                            {results.map((result, index) => (
                                <motion.div
                                    key={index}
                                    initial={motionReady ? { opacity: 0, y: 12, scale: 0.93 } : false}
                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                    transition={motionReady ? { type: 'spring', stiffness: 300, damping: 30, mass: 0.78, delay: 1.65 + index * 0.32 } : { duration: 0 }}
                                    className="hover:bg-foreground/3 flex cursor-pointer select-none gap-4 rounded-lg p-4">
                                    <div className="relative h-fit">
                                        <div className={`before:border-foreground/5 relative size-10 overflow-hidden rounded-xl p-1.5 before:absolute before:inset-0 before:rounded-xl before:border ${result.imageSurface}`}>
                                            <Image
                                                src={result.image}
                                                alt={result.title}
                                                width={120}
                                                height={120}
                                                className="size-full object-contain"
                                            />
                                        </div>
                                        <div className="bg-background translate-1/2 absolute bottom-0 right-0 flex size-5 items-center justify-center overflow-hidden rounded-full border border-black/5 p-0.5 shadow-sm dark:border-white/10">
                                            <Image
                                                src={result.badge}
                                                alt=""
                                                width={20}
                                                height={20}
                                                className="size-full object-contain"
                                            />
                                        </div>
                                    </div>

                                    <div className="flex-1 space-y-1">
                                        <div className="font-medium">{result.title}</div>
                                        <span className="text-foreground block text-xs">
                                            From <span className="text-muted-foreground"> {result.filename}</span>
                                        </span>
                                    </div>
                                </motion.div>
                            ))}
                        </motion.div>
                    </div>
                </div>
            </div>
        </div>
    )
}

export default AiSearch2Illustration
