import { describe, expect, it } from 'vitest'
import type { SerializedBlockDefinition } from '@norav/content-schema'
import { buildDrafts, toFormErrors, type EditorBlock } from '../page-drafts'

const definition = {
  type: 'hero',
  defaults: { content: { title: 'Default' }, settings: { tone: 'dark', wide: false } },
} as unknown as SerializedBlockDefinition

const block = (over: Partial<EditorBlock> = {}): EditorBlock => ({
  id: 'b1',
  type: 'hero',
  anchor_id: null,
  is_visible: true,
  settings: { wide: true },
  version: 3,
  translations: {
    en: { content: { title: 'Hello', sub: 'World' }, status: 'current' },
    ru: { content: { title: 'Привет' }, status: 'stale' },
  },
  ...over,
})

describe('toFormErrors', () => {
  it('keeps the errors of the language on screen and of the block’s own fields', () => {
    const errors = toFormErrors(
      [
        { path: 'translations.en.title', message: 'Too long' },
        { path: 'translations.ru.title', message: 'Other language' },
        { path: 'settings.tone', message: 'Pick one' },
        { path: 'data.url', message: 'Not for blocks' },
      ],
      'en',
      'settings',
    )
    expect(errors).toEqual({ title: 'Too long', tone: 'Pick one' })
  })

  it('reads a collection entry’s own fields under data', () => {
    expect(toFormErrors([{ path: 'data.url', message: 'Bad' }], 'en', 'data')).toEqual({ url: 'Bad' })
  })

  it('returns nothing for a refusal without fields', () => {
    expect(toFormErrors(undefined, 'en', 'settings')).toEqual({})
  })
})

describe('buildDrafts', () => {
  const byType = new Map([['hero', definition]])

  it('lays each translation over its source, so inherited values show', () => {
    const drafts = buildDrafts([block()], byType, ['en', 'ru'], 'en')
    expect(drafts.b1?.content.en).toEqual({ title: 'Hello', sub: 'World' })
    expect(drafts.b1?.content.ru).toEqual({ title: 'Привет', sub: 'World' })
  })

  it('fills settings from the definition’s defaults under the block’s own', () => {
    const drafts = buildDrafts([block()], byType, ['en'], 'en')
    expect(drafts.b1?.settings).toEqual({ tone: 'dark', wide: true })
    expect(drafts.b1?.version).toBe(3)
    expect(drafts.b1?.isVisible).toBe(true)
  })

  it('starts a block with no source text from the definition’s default content', () => {
    const drafts = buildDrafts([block({ translations: {} })], byType, ['en'], 'en')
    expect(drafts.b1?.content.en).toEqual({ title: 'Default' })
  })
})
