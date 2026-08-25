import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const source = fs.readFileSync(path.join(process.cwd(), 'src/components/call-to-action-3.tsx'), 'utf8')

describe('landing final CTA', () => {
    it('uses localized plan-finder copy and keeps the homepage conversion destinations explicit', () => {
        expect(source).toContain("useTranslations('landingV3.final')")
        expect(source).toContain("localizedPath(locale, '/checkup')")
        expect(source).toContain('href="#pricing"')
        expect(source).not.toContain('/api/leads')
        expect(source).not.toContain('<form')
    })
})
