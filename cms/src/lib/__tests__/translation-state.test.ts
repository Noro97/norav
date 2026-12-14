import { describe, expect, it } from 'vitest'
import { liveSource, sourceChanges } from '../translation-drift'
import { cellState, changeLabel, copyChanged, describeCell, driftKey, SHOWN_CHANGES, unitCopy, type CellInput } from '../translation-state'

const section = (overrides: Partial<CellInput>): CellInput => ({
  type: 'block',
  kind: 'projects_intro',
  source: { title: 'Selected work', body: 'Things built for teams.' },
  translation: { title: 'Избранное', body: 'Сделано для команд.' },
  status: 'ready',
  base: null,
  since: null,
  reviewedAt: null,
  ...overrides,
})

describe('cellState', () => {
  it('calls a translation with none of the words missing, whatever its status', () => {
    expect(cellState({ status: 'ready', fields: 2, untranslated: 2 })).toBe('missing')
    expect(cellState({ status: 'stale', fields: 2, untranslated: 2 })).toBe('missing')
  })

  it('calls one behind English stale before it counts the gaps', () => {
    expect(cellState({ status: 'stale', fields: 2, untranslated: 1 })).toBe('stale')
    expect(cellState({ status: 'stale', fields: 2, untranslated: 0 })).toBe('stale')
  })

  it('calls a gap missing and the rest ready', () => {
    expect(cellState({ status: 'ready', fields: 2, untranslated: 1 })).toBe('missing')
    expect(cellState({ status: 'ready', fields: 2, untranslated: 0 })).toBe('ready')
    expect(cellState({ status: null, fields: 0, untranslated: 0 })).toBe('ready')
  })
})

describe('describeCell', () => {
  it('is missing with no translation row at all, even marked ready', () => {
    const cell = describeCell(section({ translation: undefined }))
    expect(cell).toMatchObject({ state: 'missing', fields: 2, untranslated: 2, changes: [], changeCount: 0 })
  })

  it('lists what English changed since the review for a stale translation', () => {
    const cell = describeCell(
      section({
        status: 'stale',
        base: { title: 'Selected work', body: 'Built for teams.' },
        since: 'review',
        reviewedAt: '2026-12-01 10:00:00+00',
      }),
    )
    expect(cell.state).toBe('stale')
    expect(cell.changes).toEqual([
      { path: 'body', label: 'Line under the title', before: 'Built for teams.', after: 'Things built for teams.' },
    ])
    expect(cell).toMatchObject({ changeCount: 1, since: 'review', reviewedAt: '2026-12-01 10:00:00+00' })
  })

  it('shows the first few changes and counts them all', () => {
    const titles = Array.from({ length: SHOWN_CHANGES + 3 }, (_, index) => ({ label: `Item ${index}` }))
    const cell = describeCell({
      type: 'setting',
      kind: 'profile',
      source: { name: 'Name', languages: titles.map((t) => ({ name: t.label, level: 'Native' })) },
      translation: { name: 'Имя', languages: titles.map(() => ({ name: 'Язык', level: 'Родной' })) },
      status: 'stale',
      base: { name: 'Name', languages: [] },
      since: 'live',
      reviewedAt: null,
    })
    expect(cell.changes).toHaveLength(SHOWN_CHANGES)
    expect(cell.changeCount).toBeGreaterThan(SHOWN_CHANGES)
  })

  it('names no changes for a ready one and no base for a stale one with nothing to compare', () => {
    expect(describeCell(section({ base: { title: 'Other' } })).changes).toEqual([])
    const stale = describeCell(section({ status: 'stale', base: null }))
    expect(stale).toMatchObject({ state: 'stale', changes: [], changeCount: 0, since: null })
  })
})

describe('unitCopy', () => {
  it('takes only the words: a post’s copy, a listing’s words, a profile’s translated fields', () => {
    expect(unitCopy('post', 'post', { title: 'T', bodyHtml: '<p>B</p>', seo: { title: 'S' } })).toEqual({
      title: 'T',
      excerpt: '',
      bodyHtml: '<p>B</p>',
      seo: { title: 'S', description: '' },
    })
    expect(unitCopy('seo', 'seo', { title: 'T', description: 'D', ogImage: 'media:1' })).toEqual({
      title: 'T',
      description: 'D',
      ogImageAlt: undefined,
    })
    const profile = unitCopy('setting', 'profile', { name: 'N', email: 'a@b.c', links: { github: 'x' } })
    expect(profile).toEqual({ name: 'N' })
  })

  it('has nothing for a kind it does not know', () => {
    expect(unitCopy('block', 'no_such_block', { title: 'x' })).toEqual({})
    expect(unitCopy('setting', 'theme', { accent: 'x' })).toEqual({})
  })
})

describe('changeLabel', () => {
  it('names a changed place as its editor does', () => {
    expect(changeLabel('block', 'projects_intro', 'title')).toBe('Title')
    expect(changeLabel('post', 'post', 'seo.description')).toBe('Search description')
    expect(changeLabel('seo', 'seo', 'ogImageAlt')).toBe('What the image shows')
    expect(changeLabel('setting', 'profile', 'roles.1.role')).toMatch(/2 › /)
    expect(changeLabel('block', 'no_such_block', 'title')).toBe('title')
  })
})

describe('copyChanged', () => {
  it('is true only when the words moved', () => {
    expect(copyChanged('setting', 'profile', { name: 'A', email: 'a@x' }, { name: 'A', email: 'b@x' })).toBe(false)
    expect(copyChanged('setting', 'profile', { name: 'A' }, { name: 'B' })).toBe(true)
    expect(copyChanged('seo', 'seo', { title: 'T', ogImage: 'a' }, { title: 'T', ogImage: 'b' })).toBe(false)
  })
})

describe('driftKey', () => {
  it('keys each unit as translation-drift keys it in a publication', () => {
    expect(driftKey({ type: 'block', id: 'b1' }, {})).toBe('block:b1')
    expect(driftKey({ type: 'entry', id: 'e1' }, { collection: 'projects' })).toBe('entry:projects:e1')
    expect(driftKey({ type: 'post', id: 'p1' }, {})).toBe('entry:posts:p1')
    expect(driftKey({ type: 'seo', id: 'page-id' }, { slug: 'about' })).toBe('seo:about')
    expect(driftKey({ type: 'setting', id: 'profile' }, {})).toBe('setting:profile')
  })
})

describe('sourceChanges', () => {
  it('counts a place the earlier English lacked as empty, so one still empty is no change', () => {
    expect(sourceChanges({ title: 'T', seo: { title: '', description: 'New' } }, { title: 'T', seo: {} })).toEqual([
      { path: 'seo.description', before: '', after: 'New' },
    ])
  })

  it('names each changed place by its dotted path, a new one from nothing', () => {
    expect(
      sourceChanges({ title: 'New', items: [{ label: 'One' }, { label: 'Two' }] }, { title: 'Old', items: [{ label: 'One' }] }),
    ).toEqual([
      { path: 'title', before: 'Old', after: 'New' },
      { path: 'items.1.label', before: '', after: 'Two' },
    ])
  })
})

describe('liveSource', () => {
  const payload = {
    locales: {
      en: {
        settings: { profile: { name: 'Live name' } },
        pages: [{ slug: 'home', seo: { en: { title: 'Home' } }, blocks: [{ id: 'b1', type: 'hero', content: { title: 'Live' } }] }],
        collections: {},
      },
      ru: {
        settings: { profile: { name: 'Живое имя' } },
        pages: [{ slug: 'home', seo: { ru: { title: 'Главная' } }, blocks: [{ id: 'b1', type: 'hero', content: { title: 'Живое' } }] }],
        collections: {},
      },
    },
  }

  it('finds a setting’s English and a section’s English in the live publication', () => {
    expect(liveSource(payload, 'setting:profile')).toEqual({ name: 'Live name' })
    expect(liveSource(payload, 'block:b1')).toEqual({ title: 'Live' })
  })

  it('has nothing for what the publication does not hold, or no publication', () => {
    expect(liveSource(payload, 'setting:theme')).toBeUndefined()
    expect(liveSource(payload, 'block:gone')).toBeUndefined()
    expect(liveSource(undefined, 'setting:profile')).toBeUndefined()
  })
})
