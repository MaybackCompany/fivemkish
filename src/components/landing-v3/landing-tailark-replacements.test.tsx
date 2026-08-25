// @vitest-environment jsdom

import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { NextIntlClientProvider } from 'next-intl'
import CallToActionThree from '@/components/call-to-action-3'
import DescriptionListSeven from '@/components/description-list-7'
import FeaturesTwo from '@/components/features-2'
import HowItWorksSeven from '@/components/how-it-works-7'
import StatsSix from '@/components/stats-6'
import { SupportLevers } from '@/components/landing-v3/SupportLevers'
import englishMessages from '@/messages/en.json'

vi.mock('next/image', () => ({
    // eslint-disable-next-line @next/next/no-img-element
    default: ({ alt = '', ...props }: React.ImgHTMLAttributes<HTMLImageElement>) => <img alt={alt} {...props} />,
}))

const renderLocalized = (component: React.ReactNode) => renderToStaticMarkup(
    <NextIntlClientProvider locale="en" messages={englishMessages}>
        {component}
    </NextIntlClientProvider>,
)

describe('Landing Tailark replacements', () => {
    it('keeps the exact stats-6 registry element and class contract with approved proof data', () => {
        const html = renderLocalized(<StatsSix />)
        const host = document.createElement('div')
        host.innerHTML = html
        const section = host.querySelector<HTMLElement>('section#immediate-proof')!
        const container = section.firstElementChild as HTMLElement
        const layout = container.firstElementChild as HTMLElement
        const copyColumn = layout.children[0] as HTMLElement
        const metrics = copyColumn.children[1] as HTMLElement
        const firstMetric = metrics.children[0] as HTMLElement
        const secondMetric = metrics.children[1] as HTMLElement
        const proofColumn = layout.children[1] as HTMLElement
        const proofPanel = proofColumn.firstElementChild as HTMLElement

        expect(section.className).toBe('bg-background py-16 md:py-24')
        expect(container.className).toBe('mx-auto max-w-5xl px-6')
        expect(layout.className).toBe('grid gap-6 sm:grid-cols-2 md:gap-12 lg:gap-24')
        expect(metrics.className).toBe('mb-12 mt-6 grid grid-cols-2 gap-2 divide-x md:mb-0')
        expect(firstMetric.className).toBe('space-y-2')
        expect(firstMetric.firstElementChild?.className).toBe('bg-linear-to-b from-foreground to-muted-foreground bg-clip-text text-4xl font-bold text-transparent')
        expect(firstMetric.lastElementChild?.tagName).toBe('P')
        expect(firstMetric.lastElementChild?.className).toBe('text-muted-foreground text-sm')
        expect(secondMetric.className).toBe('space-y-2 pl-6')
        expect(secondMetric.firstElementChild?.className).toBe('bg-linear-to-b from-foreground to-muted-foreground bg-clip-text text-4xl font-bold text-transparent')
        expect(secondMetric.lastElementChild?.tagName).toBe('P')
        expect(secondMetric.lastElementChild?.className).toBe('text-muted-foreground text-sm')
        expect(proofColumn.className).toBe('relative')
        expect(proofPanel.className).toBe('before:bg-primary relative max-w-xl space-y-6 pl-6 before:absolute before:inset-y-0 before:left-0 before:w-1 before:rounded-full')
        expect(proofPanel.dataset.proofState).toBeUndefined()
        expect(proofPanel.dataset.evidenceId).toBe('testimonial-teelee')
        expect(proofPanel.querySelector('img')?.className).toBe('h-5 w-fit')
        expect(proofPanel.querySelector('p')?.className).toBe('text-foreground')
        expect(proofPanel.querySelector('strong')?.className).toBe('block font-medium')
        expect(section.querySelector('a')).toBeNull()
        expect(html).toContain('2 paths')
        expect(html).toContain('3 levels')
        expect(html).not.toContain('Source:')
        expect(proofPanel.textContent).toContain('Last night I had my 2nd 1-on-1')
        expect(proofPanel.textContent).toContain('TeeLee')
        expect(html).toContain('src="/brand/fivemcoach/wordmark-light.svg"')
    })

    it('keeps the how-it-works-7 three-column structure and decorators', () => {
        const html = renderLocalized(<HowItWorksSeven />)

        expect(html).toContain('@4xl:grid-cols-3')
        expect(html.match(/mask-radial-from-15%/g)).toHaveLength(4)
        expect(html).toContain('Self-serve')
        expect(html).toContain('Guided')
        expect(html).toContain('Done-for-you')
        expect(html).toContain('src="/brand/fivemcoach/mark-dark.png"')
        expect(html).toContain('src="/r2-cache/teelee.webp"')
        expect(html).not.toMatch(/05 PM|06 PM|mark-light\.png/)
        expect(html).not.toMatch(/ReemExtreme|reem\.webp|faster progress/i)
    })

    it('keeps bento-10 while separating scene copy from claims and repeated proof', () => {
        const html = renderLocalized(<SupportLevers />)

        expect(html).toContain('@4xl:grid-cols-3')
        expect(html.match(/Organize your community/g)).toHaveLength(1)
        expect(html.match(/Make the project easier to understand/g)).toHaveLength(1)
        expect(html).toContain('Community hub')
        expect(html).toContain('Clearer presence')
        expect(html).not.toMatch(/>410<|>205</)
        expect(html).not.toContain("Last night I had my 2nd 1-on-1")
        expect(html).toContain('Big shout out for advice on small things with large impact')
        expect(html).not.toContain('Find My Plan')
    })

    it('keeps the features-2 two-panel structure with task-specific illustrations', () => {
        const html = renderLocalized(<FeaturesTwo />)

        expect(html).toContain('id="method"')
        expect(html).toContain('id="method-title"')
        expect(html).toContain('Start with the right path. Add help when the work needs it.')
        expect(html).toContain('@4xl:grid-cols-2')
        expect(html.match(/row-span-2/g)).toHaveLength(2)
        expect(html.match(/grid grid-cols-\[auto_1fr_auto\]/g)).toHaveLength(2)
        expect(html).not.toContain('id="gemini__a"')
        expect(html).not.toContain('fill="#F26207"')
        expect(html).toContain('>Build</h3>')
        expect(html).toContain('>Check</h3>')
        expect(html).toContain('>01</span>')
        expect(html).toContain('>02</span>')
        expect(html).toContain('Choose the next relevant resource')
        expect(html).toContain('Build, check, and ask for help')
        expect(html).toContain('src="/brand/fivemcoach/mark-dark.png"')
        expect(html).not.toMatch(/Méschac Irung|avatars\.githubusercontent\.com/i)
    })

    it('keeps the description-list-7 six-item structure', () => {
        const html = renderLocalized(<DescriptionListSeven />)

        expect(html).toContain('@2xl:grid-cols-3')
        expect(html.match(/<dt/g)).toHaveLength(6)
        expect(html).toContain('Operator')
        expect(html).toContain('Outcomes')
        expect(html).toContain('drop-shadow-emerald-500/15')
        expect(html).toContain('drop-shadow-blue-500/15')
        expect(html).toContain('drop-shadow-purple-500/15')
    })

    it('keeps the call-to-action-3 centered shell while closing on checkup and pricing', () => {
        const html = renderLocalized(<CallToActionThree />)

        expect(html).toContain('mx-auto max-w-2xl text-center')
        expect(html).toContain('Find My Plan')
        expect(html).toContain('See Plans &amp; Pricing')
        expect(html).toContain('href="/checkup"')
        expect(html).toContain('href="#pricing"')
        expect(html).toContain('cta-chromatic')
        expect(html).not.toContain('Choose your route before you choose a plan.')
        expect(html).not.toContain('<form')
        expect(html).not.toContain('type="email"')
    })
})
