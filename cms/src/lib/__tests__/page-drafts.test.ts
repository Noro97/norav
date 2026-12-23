import { describe, expect, it } from 'vitest'
import type { SerializedBlockDefinition } from '@norav/content-schema'
import type { FormField } from '@norav/content-schema'
import { unsavedText } from '../draft-diff'
import {
  anchorProblem,
  blockPatch,
  buildDrafts,
  CLEAN,
  dirtyTranslations,
  editDraft,
  isDirty,
  languageList,
  previewPatch,
  markDirty,
  markSaved,
  mergeReloaded,
  neighbourOf,
  rebaseHeld,
  replaceDraft,
  toFormErrors,
  withSavedTranslations,
  type Draft,
  type EditorBlock,
  type Work,
} from '../page-drafts'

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

const draft = (title: string, version = 1): Draft => ({
  version,
  isVisible: true,
  settings: {},
  content: { en: { title, link: '/work' }, ru: { title: `${title} (ru)`, link: '/work' } },
})

const form: FormField[] = [
  { field: 'title', label: 'Title', control: 'text' },
  { field: 'link', label: 'Link', control: 'text', localized: false },
]

describe('dirty marks', () => {
  it('records the languages touched and the section’s own fields apart', () => {
    const mark = markDirty(markDirty(markDirty(undefined, 'ru'), 'ru'), 'own')
    expect(mark).toEqual({ own: true, locales: ['ru'] })
    expect(isDirty(mark)).toBe(true)
    expect(isDirty(CLEAN)).toBe(false)
    expect(isDirty(undefined)).toBe(false)
  })
})

describe('work on a screen', () => {
  const start: Work<Draft> = { drafts: { a: draft('A'), b: draft('B') }, dirty: {} }

  it('marks the part an edit touched and leaves the others alone', () => {
    const edited = editDraft(start, 'a', 'ru', (d) => ({ ...d, content: { ...d.content, ru: { title: 'А' } } }))
    expect(edited.dirty).toEqual({ a: { own: false, locales: ['ru'] } })
    expect(edited.drafts.b).toBe(start.drafts.b)
    expect(start.dirty).toEqual({})
    expect(editDraft(start, 'missing', 'en', (d) => d)).toBe(start)
  })

  it('keeps a dirty draft through a reload, its version too, and takes the server’s for the rest', () => {
    const edited = editDraft(start, 'a', 'en', (d) => ({ ...d, content: { ...d.content, en: { title: 'Typed' } } }))
    const merged = mergeReloaded(edited, { a: draft('Server A', 2), b: draft('Server B', 2), c: draft('New') })

    expect(merged.drafts.a?.content.en.title).toBe('Typed')
    expect(merged.drafts.a?.version).toBe(1)
    expect(merged.dirty.a).toEqual({ own: false, locales: ['en'] })
    expect(merged.drafts.b?.content.en.title).toBe('Server B')
    expect(merged.drafts.c).toBeDefined()
  })

  it('sets held text beside what a reload brought, so a change on the server doesn’t read as typed here', () => {
    const held = { kind: 'reloaded', mine: draft('Mine', 1), base: draft('Theirs', 2), version: 1 } as const
    const before: Work<Draft> = { ...start, drafts: { ...start.drafts, a: draft('Theirs', 2) } }
    const after = mergeReloaded(before, { a: draft('Theirs again', 3), b: start.drafts.b! })
    const { a } = rebaseHeld({ a: held }, before, after)
    expect(a).toMatchObject({ kind: 'reloaded', version: 1, base: { content: { en: { title: 'Theirs again' } } } })
    expect(unsavedText(a, after.drafts.a!)?.text.content.en.title).toBe('Mine')
  })

  it('leaves held text as it was beside a draft the reload kept, and drops it with its row', () => {
    const held = { kind: 'reloaded', mine: draft('Mine', 1), base: draft('Theirs', 2), version: 1 } as const
    const before = editDraft(start, 'a', 'en', (d) => ({ ...d, content: { ...d.content, en: { title: 'Typed since' } } }))
    const after = mergeReloaded(before, { a: draft('Theirs again', 3) })
    const rebased = rebaseHeld({ a: held, b: held }, before, after)
    expect(rebased.a).toBe(held)
    expect(rebased.b).toBeUndefined()
  })

  it('drops drafts of rows that are gone, dirty or not', () => {
    const edited = editDraft(start, 'b', 'en', (d) => d)
    expect(mergeReloaded(edited, { a: draft('A') })).toEqual({ drafts: { a: draft('A') }, dirty: {}, edits: {} })
  })

  it('a save makes a draft clean, a reload of one replaces it', () => {
    const edited = editDraft(start, 'a', 'en', (d) => d)
    const saved = markSaved(edited, 'a', (d) => ({ ...d, version: 2 }))
    expect(saved.dirty).toEqual({})
    expect(saved.drafts.a?.version).toBe(2)

    const replaced = replaceDraft(edited, 'a', draft('Fresh', 5))
    expect(replaced.dirty).toEqual({})
    expect(replaced.drafts.a?.version).toBe(5)
  })
})

describe('what a save sends', () => {
  it('sends every dirty language, the source first, and strips what a translation inherits', () => {
    const sent = dirtyTranslations(draft('A').content, { own: false, locales: ['ru', 'en'] }, form, 'en')
    expect(sent).toEqual([
      { locale: 'en', content: { title: 'A', link: '/work' } },
      { locale: 'ru', content: { title: 'A (ru)' } },
    ])
  })

  it('sends the section’s own fields with no language when only those changed', () => {
    const patch = blockPatch({ ...draft('A', 7), isVisible: false }, { own: true, locales: [] }, form, 'en')
    expect(patch).toEqual({ version: 7, isVisible: false, settings: {}, translations: [] })
  })

  it('takes the saved languages and the server’s statuses back into the section', () => {
    const saved = withSavedTranslations(block(), 4, [{ locale: 'en', content: { title: 'New' } }], { en: 'ready', ru: 'stale' })
    expect(saved.version).toBe(4)
    expect(saved.translations.en).toEqual({ content: { title: 'New' }, status: 'ready' })
    expect(saved.translations.ru?.status).toBe('stale')
  })

  it('sends the anchor only when it changed, and an empty one as none', () => {
    const base = draft('A', 7)
    expect(blockPatch({ ...base, anchorId: 'work' }, { own: true, locales: [] }, form, 'en', 'work')).not.toHaveProperty('anchorId')
    expect(blockPatch({ ...base, anchorId: ' cases ' }, { own: true, locales: [] }, form, 'en', 'work').anchorId).toBe('cases')
    expect(blockPatch({ ...base, anchorId: '' }, { own: true, locales: [] }, form, 'en', 'work').anchorId).toBeNull()
  })

  it('says what is wrong with an anchor before the server is asked', () => {
    expect(anchorProblem('', ['work'])).toBeNull()
    expect(anchorProblem('case-studies', ['work', null])).toBeNull()
    expect(anchorProblem('two words', [])).toMatch(/Letters, digits/)
    expect(anchorProblem('x'.repeat(65), [])).toMatch(/64/)
    expect(anchorProblem('work', ['work'])).toMatch(/Another section on this page is anchored at #work/)
  })

  it('names the languages it saved', () => {
    expect(languageList(['en', 'ru'])).toBe('EN and RU')
    expect(languageList(['ru'])).toBe('RU')
  })
})

describe('neighbourOf', () => {
  it('picks the next section when one goes, else the one before', () => {
    expect(neighbourOf(['a', 'b', 'c'], 'b')).toBe('c')
    expect(neighbourOf(['a', 'b', 'c'], 'c')).toBe('b')
    expect(neighbourOf(['a'], 'a')).toBe('')
    expect(neighbourOf(['a', 'b'], 'zz')).toBe('a')
  })
})

describe('previewPatch', () => {
  const form: FormField[] = [
    { field: 'title', label: 'Title', control: 'text' },
    { field: 'url', label: 'Address', control: 'link', localized: false },
    { field: 'layout', label: 'Layout', control: 'select', source: 'settings' },
  ]
  const draft = {
    content: { en: { title: 'Hello', url: '/new' }, ru: { title: '' } } as Record<'en' | 'ru', Record<string, unknown>>,
    settings: { layout: 'cards' },
  }
  const values = (patch: ReturnType<typeof previewPatch>) => Object.fromEntries((patch?.content ?? []).map((leaf) => [leaf.path, leaf.value]))

  it('draws the source text where a translation is empty and a field that is not translated, as the site does', () => {
    expect(values(previewPatch('b1', form, draft, { own: false, locales: ['ru'] }, 'ru', 'en'))).toEqual({ title: 'Hello', url: '/new' })
  })

  it('shows an edit in the source language in the other language too', () => {
    expect(values(previewPatch('b1', form, draft, { own: false, locales: ['en'] }, 'ru', 'en'))).toEqual({ title: 'Hello', url: '/new' })
  })

  it('sends nothing for a language whose text is saved, or with nothing unsaved', () => {
    expect(previewPatch('b1', form, draft, { own: false, locales: ['ru'] }, 'en', 'en')).toBeNull()
    expect(previewPatch('b1', form, draft, undefined, 'en', 'en')).toBeNull()
    expect(previewPatch('b1', form, draft, { own: true, locales: [] }, 'en', 'en')?.settings).toEqual([{ path: 'layout', value: 'cards' }])
  })
})
