import { CheckCircle2, Layers3 } from '@/components/icons'

interface AiMemoryIllustrationProps {
    title: string
    status: string
    group: string
    steps: readonly string[]
    summary: string
}

export const AiMemoryIllustration = ({ title, status, group, steps, summary }: AiMemoryIllustrationProps) => {
    return (
        <div
            aria-hidden
            className="min-w-xs">
            <div className="perspective-dramatic flex flex-col gap-4">
                <div className="mask-radial-[100%_100%] mask-radial-from-75% mask-radial-at-top-left rotate-x-5 rotate-z-6 -rotate-4 pl-6 pt-1">
                    <div className="bg-background/75 ring-border-illustration shadow-black/6.5 rounded-2xl p-2 shadow-lg ring-1">
                        <div className="flex items-center gap-2 px-4 py-3">
                            <div className="text-sm font-medium">{title}</div>
                            <div className="bg-primary/10 text-primary ml-auto rounded-full px-2 py-0.5 text-xs">{status}</div>
                        </div>
                        <div className="bg-card ring-border-illustration rounded-xl p-4 ring-1">
                            <div className="space-y-3">
                                <div className="text-muted-foreground text-xs">{group}</div>

                                <div className="bg-muted relative h-3 overflow-hidden rounded-full">
                                    <div className="bg-primary/40 absolute inset-y-0 left-0 w-[30%] rounded-full"></div>
                                    <div className="bg-primary absolute inset-y-0 left-[30%] w-[45%] rounded-full"></div>
                                    <div className="absolute inset-0 flex items-center justify-center text-[8px] font-medium text-white">3 / 3</div>
                                </div>
                            </div>

                            <div className="mt-4 space-y-3">
                                <div className="space-y-1.5">
                                    {steps.map((step) => (
                                        <div key={step} className="bg-primary/10 ring-primary/20 flex items-center gap-2 rounded-lg p-2 ring-1">
                                            <CheckCircle2 className="text-primary size-3.5 shrink-0" />
                                            <div className="flex-1 truncate text-[10px]">{step}</div>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="text-muted-foreground mt-3 flex items-center gap-2 text-xs">
                                <Layers3 className="size-3.5 shrink-0" />
                                <div className="line-clamp-1">{summary}</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}

export default AiMemoryIllustration
