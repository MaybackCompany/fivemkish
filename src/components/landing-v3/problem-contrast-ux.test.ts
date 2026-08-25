import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const css = fs.readFileSync(path.join(process.cwd(), 'src/components/landing-v3/landing-v3.css'), 'utf8')

describe('problem comparison UX contract', () => {
    it('keeps the centered compact comparison measurements', () => {
        expect(css).toContain('.landing-page-shell .lv3-root .lv3-problem .wrap { max-width: 1080px; }')
        expect(css).toContain('.landing-page-shell .lv3-root .lv3-problem { padding-block: 72px;')
        expect(css).toContain('.landing-page-shell .lv3-root .lv3-contrast { max-width: 1040px; gap: 14px; }')
        expect(css).toContain('.landing-page-shell .lv3-root .lv3-momentum-chart { height: 158px;')
        expect(css).toContain('.landing-page-shell .lv3-root .lv3-contrast__choices li { min-height: 118px;')
    })

    it('keeps explicit dark-mode contrast for the uncertain chart', () => {
        expect(css).toContain(':root[data-theme="dark"] .landing-page-shell .lv3-root .lv3-momentum-chart--uncertain')
        expect(css).toContain('background: rgb(15 23 34 / .82);')
        expect(css).toContain('fill: #f1f5f9;')
    })
})
