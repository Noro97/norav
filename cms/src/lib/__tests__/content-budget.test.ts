import { gzipSync } from 'node:zlib'
import { CONTENT_BUDGET, CONTENT_BUDGET_WARNING, splitSnapshot, type Snapshot } from '@norav/content-schema'
import { describe, expect, it } from 'vitest'
import { LIMITS } from '../../../../scripts/check-bundle-size.mjs'
import { budgetProblems, measureContent, type ContentBudget } from '../content-budget'
import type { PublicationPayload } from '../publish'

const block = (id: string, type: string, content: Record<string, unknown>) => ({ id, type, anchorId: null, content, settings: {} })

const snapshot = (locale: 'en' | 'ru', text: string): Snapshot => ({
  version: 0,
  locale,
  checksum: 'c',
  publishedAt: 'now',
  settings: {},
  collections: {},
  pages: [
    { slug: 'site', seo: {}, blocks: [block('f', 'site_footer', { note: 'footer' })] },
    { slug: 'home', seo: { [locale]: { title: 'Home' } }, blocks: [block('h', 'hero', { title: 'Hi', body: text })] },
    { slug: 'work/yerkir', seo: {}, blocks: [block('y', 'case_study', { title: 'Yerkir', body: text.repeat(3) })] },
  ],
})
const payload = (en: string, ru: string): PublicationPayload => ({ locales: { en: snapshot('en', en), ru: snapshot('ru', ru) } })
const gzip = (text: string) => gzipSync(Buffer.from(text), { level: 9 }).length

describe('the content budget', () => {
  it("is the site's own limits, read from the one shared place", () => {
    expect(LIMITS.shell).toBe(CONTENT_BUDGET.shell)
    expect(LIMITS.page).toBe(CONTENT_BUDGET.page)
    expect(CONTENT_BUDGET_WARNING).toBe(0.9)
  })

  it('measures each language as the site bakes it: a shell, and each page on its own, largest first', () => {
    const budget = measureContent(payload('Hello', 'Привет'), 48)
    expect(budget.limit).toBe(CONTENT_BUDGET)
    expect(budget.locales.map((size) => size.locale)).toEqual(['en', 'ru'])
    const ru = budget.locales[1]!
    expect(ru.pages.map((page) => page.slug)).toEqual(['work/yerkir', 'home'])

    const { shell, pages } = splitSnapshot({ ...snapshot('ru', 'Привет'), version: 48 })
    const yerkir = JSON.stringify(pages.find((page) => page.slug === 'work/yerkir'))
    // The page's chunk is its JSON and a few bytes of export around it.
    expect(ru.pages[0]!.raw - Buffer.byteLength(yerkir)).toBeGreaterThan(0)
    expect(ru.pages[0]!.raw - Buffer.byteLength(yerkir)).toBeLessThan(60)
    expect(ru.pages[0]!.gzip).toBeLessThan(gzip(yerkir) + 60)
    // The shell carries the next version, and a loader for each page past its JSON.
    expect(JSON.stringify(shell)).toContain('"version":48')
    const loaders = ru.shell.raw - Buffer.byteLength(JSON.stringify(shell))
    expect(loaders).toBeGreaterThan(2 * 50)
    expect(loaders).toBeLessThan(150 + 2 * 100)
  })

  it('leaves a language with no pages of its own with an empty list', () => {
    const lone = (locale: 'en' | 'ru'): Snapshot => ({ ...snapshot(locale, 'x'), pages: [snapshot(locale, 'x').pages[0]!] })
    const budget = measureContent({ locales: { en: lone('en'), ru: lone('ru') } }, 1)
    expect(budget.locales.map((size) => size.pages)).toEqual([[], []])
  })

  it('names nothing under the limits, and each shell and page over them', () => {
    const budget: ContentBudget = {
      limit: { shell: { raw: 1000, gzip: 100 }, page: { raw: 500, gzip: 50 } },
      warnAt: 0.9,
      locales: [
        { locale: 'en', shell: { raw: 950, gzip: 95 }, pages: [{ slug: 'home', raw: 500, gzip: 50 }] },
        {
          locale: 'ru',
          shell: { raw: 1200, gzip: 99 },
          pages: [
            { slug: 'work/yerkir', raw: 450, gzip: 51 },
            { slug: 'home', raw: 400, gzip: 40 },
          ],
        },
      ],
    }
    const problems = budgetProblems(budget)
    expect(problems.map((problem) => `${problem.locale} ${problem.page} ${problem.path}`)).toEqual([
      'ru (site) raw',
      'ru work/yerkir gzip',
    ])
    expect(problems[0]?.message).toMatch(/RU shell would be 1\.2 KB, past the site's budget of 1\.0 KB for the copy every page loads/)
    expect(problems[1]?.message).toMatch(/RU page work\/yerkir would be 0\.1 KB gzipped, past the site's budget of 0\.1 KB for one page/)
    expect(budgetProblems({ ...budget, locales: [budget.locales[0]!] })).toEqual([])
  })
})
