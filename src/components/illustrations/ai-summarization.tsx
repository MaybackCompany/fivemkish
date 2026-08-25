'use client'

import { Sparkles } from '@/components/icons'
import { motion, useReducedMotion } from 'motion/react'
import Image from 'next/image'

const QUESTION = 'Why did ox_inventory fail after my Qbox migration? It worked before I removed the legacy bridge.'
const ANSWER = 'qbx_core is not ready when ox_inventory starts. Load qbx_core first, remove the legacy bridge entry, then restart and verify the server console.'

export const AiSummarizationIllustration = () => {
    const shouldReduceMotion = useReducedMotion()

    return (
        <div
            aria-hidden
            className="min-w-xs max-w-xs space-y-3 rounded-[1.25rem] border border-black/10 bg-white/92 p-4 text-stone-950 shadow-2xl shadow-black/15 ring-1 ring-white/80 backdrop-blur-xl dark:border-white/10 dark:bg-stone-950/90 dark:text-white dark:ring-white/10">
            <motion.div
                initial={shouldReduceMotion ? false : { opacity: 0, y: 10, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={shouldReduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 620, damping: 34, mass: 0.75, delay: 0.05 }}
                className="-m-1 rounded-xl border border-black/5 bg-black/[0.035] p-3 dark:border-white/10 dark:bg-white/[0.055]">
                <div className="grid grid-cols-[auto_1fr] gap-2.5">
                    <div className="before:border-foreground/20 relative size-9 overflow-hidden rounded-full shadow-md before:absolute before:inset-0 before:rounded-full before:border">
                        <Image
                            src="/logos/tools/fivem.svg"
                            alt="FiveM project"
                            width={56}
                            height={56}
                            className="size-full bg-white object-contain p-1.5"
                        />
                    </div>
                    <div className="space-y-1.5">
                        <div className="flex items-end gap-1">
                            <div className="text-sm font-medium [text-trim:both]">Server Owner</div>
                            <div className="border border-transparent text-xs text-stone-500 [text-trim:both] dark:text-stone-400">now</div>
                        </div>
                        <div className="text-sm/6 text-stone-700 dark:text-stone-200">
                            {QUESTION}
                        </div>
                    </div>
                </div>
            </motion.div>

            <motion.div
                initial={shouldReduceMotion ? false : { opacity: 0, y: 8, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={shouldReduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 650, damping: 30, mass: 0.65, delay: 0.42 }}
                className="flex w-fit items-center gap-2 rounded-full border border-cyan-500/20 bg-cyan-500/10 px-2.5 py-1.5 text-xs font-medium text-stone-900 shadow-sm dark:text-white">
                <motion.span
                    animate={shouldReduceMotion ? undefined : { scale: [1, 1.12, 1] }}
                    transition={{ duration: 0.55, delay: 0.52, ease: 'easeOut' }}
                    className="flex size-6 items-center justify-center overflow-hidden rounded-lg shadow-sm">
                    <Image
                        src="/brand/fivemcoach/mark-dark.png"
                        alt=""
                        width={24}
                        height={24}
                        className="size-6 object-contain"
                    />
                </motion.span>
                FiveMCoach AI is analyzing
                <Sparkles className="size-3.5 fill-current text-cyan-600 dark:text-cyan-300" />
            </motion.div>

            <div className="relative">
                <motion.div
                    initial={shouldReduceMotion ? false : { opacity: 0 }}
                    animate={{ opacity: 0.35 }}
                    transition={{ duration: shouldReduceMotion ? 0 : 0.25, delay: shouldReduceMotion ? 0 : 0.86 }}
                    className="bg-linear-to-r/shorter from-primary absolute inset-0 rounded-xl to-emerald-500 blur-2xl"
                />
                <motion.div
                    initial={shouldReduceMotion ? false : { opacity: 0, y: 12, scale: 0.88 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={shouldReduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 540, damping: 27, mass: 0.78, delay: 0.86 }}
                    className="relative rounded-xl border border-black/10 bg-white p-3 shadow-lg shadow-black/10 ring-1 ring-black/5 dark:border-white/10 dark:bg-stone-900 dark:ring-white/10">
                    <div className="text-sm/6 text-stone-800 dark:text-stone-100">{ANSWER}</div>
                </motion.div>
            </div>

            <motion.div
                initial={shouldReduceMotion ? false : { opacity: 0, y: 6, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={shouldReduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 600, damping: 32, delay: 1.2 }}
                className="*:active:scale-98 flex items-center gap-1 *:cursor-pointer *:rounded-md *:duration-100">
                <div className="rounded bg-stone-950 px-2 py-1 text-xs font-medium text-white shadow-sm dark:bg-white dark:text-stone-950">Answer</div>
                <div className="rounded px-2 py-1 text-xs text-stone-500 hover:bg-black/5 dark:text-stone-400 dark:hover:bg-white/5">Steps</div>
                <div className="rounded px-2 py-1 text-xs text-stone-500 hover:bg-black/5 dark:text-stone-400 dark:hover:bg-white/5">Command</div>
            </motion.div>
        </div>
    )
}

export default AiSummarizationIllustration
