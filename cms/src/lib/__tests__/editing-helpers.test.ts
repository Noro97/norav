import { describe, expect, it } from 'vitest'
import type { FormField } from '@norav/content-schema'
import { entryScore, rankEntries, type PaletteEntry } from '../palette'
import { copySlug, freeSlug, likePrefix } from '../duplicate'
import { combineOutcomes, failureReason, fixReason, NOTHING_TO_SAVE, OFFLINE, SAVED } from '../save-outcome'
import { draftKey, readDrafts, removeDraft, syncDrafts, writeDraft, type DraftStore } from '../local-drafts'
import { bestHit, matchQuality, plainText, snippetAround, textLeaves } from '../content-search'
import { oneLine, sectionHeading } from '../trash'

function mapStore(): DraftStore & { items: Map<string, string> } {
  const items = new Map<string, string>()
  return {
    items,
    get length() {
      return items.size
    },
    key: (index) => [...items.keys()][index] ?? null,
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
    removeItem: (key) => void items.delete(key),
  }
}

describe('the palette ranks', () => {
  const entries: PaletteEntry[] = [
    { id: 'a', group: 'Screens', label: 'Media' },
    { id: 'b', group: 'Actions', label: 'New page', keywords: 'create add' },
    { id: 'c', group: 'Pages', label: 'About me', keywords: 'about' },
    { id: 'd', group: 'Screens', label: 'Pages' },
  ]

  it('a label that starts with the query above a word that does, above the query inside, above keywords, above letters in order', () => {
    expect(entryScore({ id: '', group: '', label: 'Pages' }, 'pa')).toBe(5)
    expect(entryScore({ id: '', group: '', label: 'New page' }, 'pa')).toBe(4)
    expect(entryScore({ id: '', group: '', label: 'Update' }, 'pda')).toBe(3)
    expect(entryScore({ id: '', group: '', label: 'New page', keywords: 'create' }, 'creat')).toBe(2)
    expect(entryScore({ id: '', group: '', label: 'New page' }, 'nwpg')).toBe(1)
    expect(entryScore({ id: '', group: '', label: 'New page' }, 'xyz')).toBe(0)
  })

  it('ignores case and accents, and an empty query keeps every entry in its order', () => {
    expect(entryScore({ id: '', group: '', label: 'Café' }, 'CAFE')).toBe(5)
    expect(rankEntries(entries, '  ').map((entry) => entry.id)).toEqual(['a', 'b', 'c', 'd'])
  })

  it('drops what does not match and keeps the order between equals', () => {
    expect(rankEntries(entries, 'pa').map((entry) => entry.id)).toEqual(['d', 'b'])
    expect(rankEntries(entries, 'add').map((entry) => entry.id)).toEqual(['b'])
  })
})

describe('a copy’s address', () => {
  it('escapes what a like pattern would read as a wildcard', () => {
    expect(likePrefix('50%_off\\')).toBe('50\\%\\_off\\\\%')
  })

  it('takes the first free name, numbered from 2', () => {
    expect(freeSlug('alpha', new Set())).toBe('alpha')
    expect(freeSlug('alpha', new Set(['alpha', 'alpha-2']))).toBe('alpha-3')
  })

  it('is the original’s with -copy, and a copy of a copy is not -copy-copy', () => {
    expect(copySlug('alpha', new Set(['alpha']))).toBe('alpha-copy')
    expect(copySlug('alpha', new Set(['alpha', 'alpha-copy']))).toBe('alpha-copy-2')
    expect(copySlug('alpha-copy-2', new Set(['alpha-copy', 'alpha-copy-2']))).toBe('alpha-copy-3')
  })
})

describe('what a run of saves came to', () => {
  it('reports the problem to act on first, and "wrote" when any save wrote', () => {
    expect(combineOutcomes([])).toEqual(NOTHING_TO_SAVE)
    expect(combineOutcomes([NOTHING_TO_SAVE, SAVED])).toEqual(SAVED)
    expect(combineOutcomes([SAVED, { kind: 'refused', reason: 'x' }, OFFLINE, { kind: 'conflict' }])).toEqual(OFFLINE)
    expect(combineOutcomes([{ kind: 'refused', reason: 'x' }, { kind: 'conflict' }])).toEqual({ kind: 'conflict' })
  })

  it('says why in the words the bar shows', () => {
    expect(failureReason({ kind: 'offline' })).toBe('offline, kept on this device')
    expect(failureReason({ kind: 'conflict' })).toBe('changed somewhere else')
    expect(failureReason({ kind: 'refused', reason: fixReason(1) })).toBe('1 field needs a fix')
    expect(fixReason(3)).toBe('3 fields need a fix')
  })
})

describe('drafts kept on this device', () => {
  it('reads back what was written under a scope, oldest first, and skips what does not parse', () => {
    const store = mapStore()
    writeDraft(store, ['page', 'home', 'b1', 'ru'], { title: 'Б' }, 3, new Date('2026-12-14T10:02:00Z'))
    writeDraft(store, ['page', 'home', 'b1', 'en'], { title: 'A' }, 3, new Date('2026-12-14T10:01:00Z'))
    writeDraft(store, ['page', 'about', 'b9', 'en'], { title: 'Elsewhere' }, 1)
    store.setItem(draftKey(['page', 'home', 'broken']), '{not json')

    const kept = readDrafts(store, ['page', 'home'])
    expect(kept.map((draft) => draft.scope.at(-1))).toEqual(['en', 'ru'])
    expect(kept[0]).toMatchObject({ value: { title: 'A' }, version: 3 })
  })

  it('does not take a scope that only starts with the same letters', () => {
    const store = mapStore()
    writeDraft(store, ['page', 'home-2', 'b1', 'en'], {}, 1)
    expect(readDrafts(store, ['page', 'home'])).toEqual([])
  })

  it('syncs to what is unsaved now: writes those, removes what it wrote before, leaves what it never wrote', () => {
    const store = mapStore()
    writeDraft(store, ['page', 'home', 'old', 'en'], { waiting: true }, 1)
    const first = syncDrafts(store, [
      { scope: ['page', 'home', 'b1', 'en'], value: 1, version: 1 },
      { scope: ['page', 'home', 'b2', 'en'], value: 2, version: 1 },
    ], new Set())
    expect(first.size).toBe(2)

    const second = syncDrafts(store, [{ scope: ['page', 'home', 'b2', 'en'], value: 3, version: 1 }], first)
    expect([...second]).toEqual([draftKey(['page', 'home', 'b2', 'en'])])
    expect(readDrafts(store, ['page', 'home']).map((draft) => draft.scope[2]).sort()).toEqual(['b2', 'old'])
  })

  it('survives a store that refuses to be written or read', () => {
    const refusing: DraftStore = {
      length: 1,
      key: () => {
        throw new Error('denied')
      },
      getItem: () => null,
      setItem: () => {
        throw new Error('quota')
      },
      removeItem: () => {
        throw new Error('denied')
      },
    }
    expect(writeDraft(refusing, ['x'], 1, 1)).toBe(false)
    expect(readDrafts(refusing, ['x'])).toEqual([])
    expect(() => removeDraft(refusing, ['x'])).not.toThrow()
    expect(syncDrafts(refusing, [{ scope: ['x'], value: 1, version: 1 }], new Set([draftKey(['y'])])).size).toBe(0)
    expect(writeDraft(null, ['x'], 1, 1)).toBe(false)
  })
})

describe('content search', () => {
  const form: FormField[] = [
    { field: 'title', label: 'Title', control: 'text' },
    { field: 'intro', label: 'Intro', control: 'textarea' },
    { field: 'body', label: 'Body', control: 'richText' },
    { field: 'cta', label: 'Button', control: 'link' },
    {
      field: 'items',
      label: 'Items',
      control: 'repeater',
      fields: [{ field: 'label', label: 'Label', control: 'text' }],
    },
    { field: 'tone', label: 'Tone', control: 'text', source: 'settings' },
  ]
  const content = {
    title: 'Selected work',
    intro: 'Things I built for teams.',
    body: '<p>Shipped &amp; <strong>measured</strong></p>',
    cta: { label: 'Read the case', href: '/work' },
    items: [{ label: 'First' }, { label: 'Second row' }],
  }

  it('finds every text a form shows, a repeater row by row, rich text as plain text, settings left out', () => {
    const leaves = textLeaves(form, content)
    expect(leaves.map((leaf) => [leaf.path, leaf.label, leaf.weight])).toEqual([
      ['title', 'Title', 5],
      ['intro', 'Intro', 2],
      ['body', 'Body', 1],
      ['cta', 'Button', 3],
      ['items.0.label', 'Items 1 › Label', 5],
      ['items.1.label', 'Items 2 › Label', 5],
    ])
    expect(leaves[2]?.text).toBe('Shipped & measured')
  })

  it('rates the whole text above its start, a word’s start above the middle of one, ignoring case and accents', () => {
    expect(matchQuality('Work', 'work')).toBe(4)
    expect(matchQuality('Workshop', 'work')).toBe(3)
    expect(matchQuality('Selected work', 'work')).toBe(2)
    expect(matchQuality('Homework', 'work')).toBe(1)
    expect(matchQuality('Résumé', 'resume')).toBe(4)
    expect(matchQuality('Nothing here', 'work')).toBe(0)
  })

  it('cuts a snippet around the match at word boundaries', () => {
    const long = `${'word '.repeat(30)}needle ${'more '.repeat(30)}`
    const snippet = snippetAround(long, 'needle')
    expect(snippet.startsWith('…')).toBe(true)
    expect(snippet.endsWith('…')).toBe(true)
    expect(snippet).toContain('needle')
    expect(snippet.length).toBeLessThan(long.length)
    expect(snippetAround('Short text', 'text')).toBe('Short text')
  })

  it('keeps the best place an item matches: a title above a paragraph, the source language on a tie', () => {
    const base = { kind: 'section' as const, id: 'b1', title: 'Work', type: 'Note', place: '/', parent: 'home' }
    const hit = bestHit(
      {
        base,
        leaves: [
          { path: 'intro', label: 'Intro', text: 'work in a paragraph', weight: 2, locale: 'en' },
          { path: 'title', label: 'Title', text: 'Work', weight: 5, locale: 'ru' },
          { path: 'title', label: 'Title', text: 'Work', weight: 5, locale: 'en' },
        ],
      },
      'work',
    )
    expect(hit).toMatchObject({ field: 'title', locale: 'en', score: 20.5 })
    expect(bestHit({ base, leaves: [{ path: 'title', label: 'Title', text: 'Other', weight: 5 }] }, 'work')).toBeNull()
  })

  it('strips tags and entities from rich text', () => {
    expect(plainText('<p>A&nbsp;&lt;b&gt;</p>\n<p>&quot;c&#39;</p>')).toBe('A <b> "c\'')
  })
})

describe('the trash names', () => {
  it('a section by its heading, else nothing', () => {
    const form: FormField[] = [
      { field: 'eyebrow', label: 'Eyebrow', control: 'text' },
      { field: 'title', label: 'Title', control: 'text' },
    ]
    expect(sectionHeading(form, { eyebrow: 'Hi', title: 'Selected work' })).toBe('Selected work')
    expect(sectionHeading(undefined, {})).toBe('')
  })

  it('a long name on one short line', () => {
    expect(oneLine('a\n  b')).toBe('a b')
    expect(oneLine('x'.repeat(100), 10)).toBe(`${'x'.repeat(9)}…`)
  })
})
