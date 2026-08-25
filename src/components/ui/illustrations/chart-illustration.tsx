'use client'
import { Area, AreaChart } from 'recharts'
import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart'

const chartData = [
    { step: 1, primarySeries: 1, secondarySeries: 1 },
    { step: 2, primarySeries: 1, secondarySeries: 1 },
    { step: 3, primarySeries: 2, secondarySeries: 2 },
    { step: 4, primarySeries: 3, secondarySeries: 4 },
    { step: 5, primarySeries: 3, secondarySeries: 2 },
    { step: 6, primarySeries: 5, secondarySeries: 6 },
]

export const ChartIllustration = ({ primaryLabel, secondaryLabel }: { primaryLabel: string; secondaryLabel: string }) => {
    const chartConfig = {
        primarySeries: { label: primaryLabel, color: 'var(--color-primary)' },
        secondarySeries: { label: secondaryLabel, color: 'var(--color-indigo-300)' },
    } satisfies ChartConfig

    return (
        <ChartContainer
            className="aspect-auto h-28"
            config={chartConfig}>
            <AreaChart
                accessibilityLayer
                data={chartData}
                margin={{
                    left: 0,
                    right: 0,
                }}>
                <defs>
                    <linearGradient
                        id="fillDesktop"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1">
                        <stop
                            offset="0%"
                            stopColor="var(--color-primarySeries)"
                            stopOpacity={0.8}
                        />
                        <stop
                            offset="55%"
                            stopColor="var(--color-primarySeries)"
                            stopOpacity={0.1}
                        />
                    </linearGradient>
                    <linearGradient
                        id="fillMobile"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1">
                        <stop
                            offset="0%"
                            stopColor="var(--color-secondarySeries)"
                            stopOpacity={0.8}
                        />
                        <stop
                            offset="55%"
                            stopColor="var(--color-secondarySeries)"
                            stopOpacity={0.1}
                        />
                    </linearGradient>
                </defs>
                <ChartTooltip
                    active
                    content={<ChartTooltipContent
                        className="dark:bg-muted"
                        hideLabel
                        formatter={(_, name, item) => (
                            <>
                                <span className="size-2.5 shrink-0 rounded-[2px]" style={{ backgroundColor: item.color }} />
                                <span>{chartConfig[name as keyof typeof chartConfig]?.label}</span>
                            </>
                        )}
                    />}
                />
                <Area
                    strokeWidth={1}
                    dataKey="secondarySeries"
                    type="natural"
                    fill="url(#fillMobile)"
                    fillOpacity={0.1}
                    stroke="var(--color-secondarySeries)"
                    stackId="a"
                />
                <Area
                    strokeWidth={1}
                    dataKey="primarySeries"
                    type="natural"
                    fill="url(#fillDesktop)"
                    fillOpacity={0.1}
                    stroke="var(--color-primarySeries)"
                    stackId="a"
                />
            </AreaChart>
        </ChartContainer>
    )
}
