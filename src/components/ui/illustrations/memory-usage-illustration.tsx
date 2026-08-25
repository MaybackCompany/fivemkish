export const MemoryUsageIllustration = ({ label, detail, outcome }: { label: string; detail: string; outcome: string }) => (
    <div className="mask-r-from-55% mask-l-from-85% -mx-8 -mb-8 flex flex-col justify-end border-b px-8 pb-8 pt-4">
        <div className="space-y-2.5">
            <span className="text-foreground block text-sm font-medium">{label}</span>
            <div className="flex justify-between text-sm">
                <span className="text-muted-foreground text-sm">{detail}</span>
                <span className="text-foreground">{outcome}</span>
            </div>
            <div className="before:bg-linear-to-r before:z-1 bg-muted after:bg-linear-to-r after:blur-xs relative my-1.5 h-1.5 rounded-full before:absolute before:inset-0 before:w-full before:rounded-full before:from-emerald-500 before:to-indigo-400 after:absolute after:inset-0 after:w-full after:from-white after:to-indigo-400 after:opacity-50 dark:before:from-white" />
        </div>
    </div>
)
