import { describe, expect, it } from 'vitest'
import type { Snapshot } from '@norav/content-schema'
import { isSummary } from '@norav/content-schema/content-split'
import { bakedPage, bakedSnapshots, loadBakedPage, loadBakedSnapshot, withPage } from '../baked'
import ru from '../snapshot.ru.json'

const snapshot = (locale: 'en' | 'ru') => ({ locale, pages: [], collections: {}, settings: {} }) as unknown as Snapshot

describe('bakedSnapshots', () => {
  it('fills the language a page did not load with the one it did', () => {
    const ru = snapshot('ru')
    expect(bakedSnapshots({ ru })).toEqual({ en: ru, ru })
  })

  it('keeps both when both are there, as the prerender has them', () => {
    const en = snapshot('en')
    const ru = snapshot('ru')
    expect(bakedSnapshots({ en, ru })).toEqual({ en, ru })
  })

  it('refuses to make a record from nothing', () => {
    expect(() => bakedSnapshots({})).toThrow(/at least one/)
  })
})

describe('loadBakedSnapshot', () => {
  it("loads each language's shell, with the page asked for whole", async () => {
    const en = await loadBakedSnapshot('en', 'work/proof')
    const ru = await loadBakedSnapshot('ru', 'work/proof')
    expect([en.locale, ru.locale]).toEqual(['en', 'ru'])
    for (const snapshot of [en, ru]) {
      expect(isSummary(snapshot.pages.find((page) => page.slug === 'work/proof'))).toBe(false)
      expect(isSummary(snapshot.pages.find((page) => page.slug === 'home'))).toBe(true)
    }
  })

  it('holds the published page whole, as the bake has it', async () => {
    const page = (await loadBakedSnapshot('ru', 'about')).pages.find((each) => each.slug === 'about')
    expect(page).toEqual((ru as unknown as Snapshot).pages.find((each) => each.slug === 'about'))
  })

  it('carries the chrome whole, and only summaries for an address that is no page', async () => {
    const shell = await loadBakedSnapshot('en', 'writing/no-such-post')
    expect(isSummary(shell.pages.find((page) => page.slug === 'site'))).toBe(false)
    expect(shell.pages.filter((page) => page.slug !== 'site').every(isSummary)).toBe(true)
  })
})

describe('loadBakedPage', () => {
  it('fetches a page once', async () => {
    expect(loadBakedPage('en', 'contact')).toBe(loadBakedPage('en', 'contact'))
    expect((await loadBakedPage('en', 'contact')).slug).toBe('contact')
  })

  it('holds a page that has come, for the provider to draw without waiting', async () => {
    expect(bakedPage('ru', 'demos/merchforge')).toBeUndefined()
    const page = await loadBakedPage('ru', 'demos/merchforge')
    await Promise.resolve()
    expect(bakedPage('ru', 'demos/merchforge')).toBe(page)
  })
})

describe('withPage', () => {
  it('puts a page in place of its summary, leaving the others and the original as they were', () => {
    const summary = { slug: 'a', seo: {}, blocks: [], summary: true }
    const other = { slug: 'b', seo: {}, blocks: [] }
    const original = { ...snapshot('en'), pages: [summary, other] } as unknown as Snapshot
    const page = { slug: 'a', seo: {}, blocks: [] }
    const next = withPage(original, page)
    expect(next.pages).toEqual([page, other])
    expect(original.pages[0]).toBe(summary)
  })
})
