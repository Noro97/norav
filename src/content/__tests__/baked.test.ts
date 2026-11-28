import { describe, expect, it } from 'vitest'
import type { Snapshot } from '@norav/content-schema'
import { bakedSnapshots, loadBakedSnapshot } from '../baked'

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
  it('loads each language from its own file', async () => {
    expect((await loadBakedSnapshot('en')).locale).toBe('en')
    expect((await loadBakedSnapshot('ru')).locale).toBe('ru')
  })
})
