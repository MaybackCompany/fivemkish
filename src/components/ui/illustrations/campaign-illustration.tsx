export const CampaignIllustration = ({ title, subtitle, firstLabel, firstValue, secondLabel, secondValue, connected, summary }: { title: string; subtitle: string; firstLabel: string; firstValue: string; secondLabel: string; secondValue: string; connected: string; summary: string }) => (
    <div
        aria-hidden
        className="before:bg-background before:z-1 mask-b-from-65% before:bg-card after:bg-card before:border-foreground/10 after:border-foreground/5 group relative -mx-4 px-4 pt-6 before:absolute before:inset-x-6 before:bottom-0 before:top-4 before:rounded-2xl before:border after:absolute after:inset-x-8 after:bottom-0 after:top-2 after:rounded-2xl after:border after:opacity-75">
        <div className="bg-illustration ring-border-illustration relative z-10 rounded-2xl border border-transparent p-4 pb-10 text-xs shadow-lg ring duration-300">
            <div className="mb-0.5 text-sm font-semibold">{title}</div>
            <div className="mb-4 flex gap-2 text-sm">
                <span>{subtitle}</span>
                <span className="text-muted-foreground">{connected}</span>
            </div>
            <div className="@md:grid-cols-2 mb-4 grid gap-2">
                <div className="bg-illustration ring-border-illustration shadow-black/6.5 flex gap-2 rounded-md p-2 shadow ring-1">
                    <div className="bg-primary w-1 rounded-full"></div>

                    <div>
                        <div className="text-sm font-medium">{firstLabel}</div>
                        <div className="text-muted-foreground line-clamp-1">{firstValue}</div>
                    </div>
                </div>
                <div className="bg-illustration ring-border-illustration shadow-black/6.5 flex gap-2 rounded-md p-2 shadow ring-1">
                    <div className="bg-primary w-1 rounded-full"></div>

                    <div>
                        <div className="text-sm font-medium">{secondLabel}</div>
                        <div className="text-muted-foreground line-clamp-1">{secondValue}</div>
                    </div>
                </div>
            </div>

            <p>
                <span className="text-primary font-medium">{summary}</span>
            </p>
        </div>
    </div>
)
