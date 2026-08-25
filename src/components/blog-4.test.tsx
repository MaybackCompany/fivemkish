// @vitest-environment jsdom
/* eslint-disable @next/next/no-img-element, @typescript-eslint/no-unused-vars */

import { act, type ImgHTMLAttributes } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import BlogFour, { type BlogFourArticle } from './blog-4'

vi.mock('next/image', () => ({
    default: ({ alt, priority: _priority, unoptimized: _unoptimized, ...props }: ImgHTMLAttributes<HTMLImageElement> & { priority?: boolean; unoptimized?: boolean }) => <img alt={alt} {...props} />,
}))

const articles: BlogFourArticle[] = [
    { slug: 'server', title: 'Server guide', description: 'Run a better server.', category: 'Guides', image: '/images/server.webp', date: '2026-08-01', href: '/blog/server', author: 'Kishi' },
    { slug: 'framework', title: 'Framework guide', description: 'Choose a framework.', category: 'Frameworks', image: '/images/framework.webp', date: '2026-07-30', href: '/blog/framework', author: 'Kishi' },
    { slug: 'launch', title: 'Launch guide', description: 'Prepare a launch.', category: 'Guides', image: '/og?title=Launch', date: '2026-07-28', href: '/blog/launch', author: 'Kishi' },
]

describe('BlogFour', () => {
    let container: HTMLDivElement
    let root: Root

    beforeEach(() => {
        ;(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true
        container = document.createElement('div')
        document.body.appendChild(container)
        root = createRoot(container)
        act(() => root.render(<BlogFour articles={articles} />))
    })

    afterEach(() => {
        act(() => root.unmount())
        container.remove()
    })

    it('renders two featured articles and preserves the remaining article grid', () => {
        expect(container.querySelectorAll('article')).toHaveLength(3)
        expect(Array.from(container.querySelectorAll('h2')).some((heading) => heading.textContent === 'More Articles')).toBe(true)
        expect(container.textContent).toContain('Server guide')
        expect(container.textContent).toContain('Framework guide')
        expect(container.textContent).toContain('Launch guide')
    })

    it('filters articles through accessible pressed-state buttons', () => {
        const guides = Array.from(container.querySelectorAll('button')).find((button) => button.textContent === 'Guides')
        expect(guides?.getAttribute('aria-pressed')).toBe('false')

        act(() => guides?.dispatchEvent(new MouseEvent('click', { bubbles: true })))

        expect(guides?.getAttribute('aria-pressed')).toBe('true')
        expect(container.textContent).toContain('Server guide')
        expect(container.textContent).toContain('Launch guide')
        expect(container.textContent).not.toContain('Framework guide')
    })
})
