import { gzipSync } from 'node:zlib'
import { CONTENT_BUDGET, CONTENT_BUDGET_WARNING, type Snapshot } from '@norav/content-schema'
import { describe, expect, it } from 'vitest'
import { LIMITS } from '../../../../scripts/check-bundle-size.mjs'
import { budgetProblems, measureContent, type ContentBudget } from '../content-budget'
import type { PublicationPayload } from '../publish'

const snapshot = (locale: 'en' | 'ru', text: string) =>
  ({ version: 0, locale, checksum: 'c', publishedAt: 'now', settings: {}, pages: [{ text }], collections: {} }) as unknown as Snapshot
const payload = (en: string, ru: string): PublicationPayload => ({ locales: { en: snapshot('en', en), ru: snapshot('ru', ru) } })

describe('the content budget', () => {
  it("is the site's own limit, read from the one shared place", () => {
    expect(LIMITS.content).toBe(CONTENT_BUDGET)
    expect(CONTENT_BUDGET_WARNING).toBe(0.9)
  })

  it('measures each language as the size check does: its bytes with the next version, and gzip at level 9', () => {
    const budget = measureContent(payload('Hello', 'Привет'), 48)
    const bytes = Buffer.from(JSON.stringify({ ...snapshot('ru', 'Привет'), version: 48 }))
    expect(budget.limit).toBe(CONTENT_BUDGET)
    expect(budget.locales.map((size) => size.locale)).toEqual(['en', 'ru'])
    expect(budget.locales[1]).toEqual({ locale: 'ru', raw: bytes.length, gzip: gzipSync(bytes, { level: 9 }).length })
  })

  it('names nothing under the limit, and each language and measure over it', () => {
    const budget: ContentBudget = {
      limit: { raw: 1000, gzip: 100 },
      warnAt: 0.9,
      locales: [
        { locale: 'en', raw: 950, gzip: 95 },
        { locale: 'ru', raw: 1200, gzip: 101 },
      ],
    }
    const problems = budgetProblems(budget)
    expect(problems.map((problem) => `${problem.locale} ${problem.path}`)).toEqual(['ru raw', 'ru gzip'])
    expect(problems[1]?.message).toMatch(/RU snapshot would be 0\.1 KB gzipped, past the site's budget of 0\.1 KB/)
    expect(budgetProblems({ ...budget, locales: [budget.locales[0]!] })).toEqual([])
  })
})
