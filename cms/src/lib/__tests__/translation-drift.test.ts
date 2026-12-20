import { describe, expect, it } from 'vitest'
import { driftReport, translationDrift } from '../translation-drift'

interface Block {
  id: string
  type: string
  content: Record<string, unknown>
}

interface Side {
  pages?: { slug: string; seo?: Record<string, unknown>; blocks: Block[] }[]
  collections?: Record<string, { id: string; slug: string; data: Record<string, unknown> }[]>
}

const payload = (en: Side, ru: Side) => ({
  locales: {
    en: { pages: [], collections: {}, ...en },
    ru: { pages: [], collections: {}, ...ru },
  },
})

const hero = (content: Record<string, unknown>, id = 'b1'): Block => ({ id, type: 'hero', content })
const home = (...blocks: Block[]) => ({ pages: [{ slug: 'home', blocks }] })

describe('translationDrift', () => {
  it('names a block whose English changed while its Russian, worded on its own, did not', () => {
    const live = payload(home(hero({ title: 'Old line', note: 'Same' })), home(hero({ title: 'Старая строка', note: 'Так же' })))
    const next = payload(home(hero({ title: 'New line', note: 'Same' })), home(hero({ title: 'Старая строка', note: 'Так же' })))
    expect(translationDrift(live, next)).toEqual([
      {
        locale: 'ru',
        key: 'block:b1',
        where: 'home/hero',
        places: [{ path: 'title', before: 'Old line', after: 'New line', translation: 'Старая строка' }],
      },
    ])
  })

  it('says nothing when the Russian changed too', () => {
    const live = payload(home(hero({ title: 'Old' })), home(hero({ title: 'Старое' })))
    const next = payload(home(hero({ title: 'New' })), home(hero({ title: 'Новое' })))
    expect(translationDrift(live, next)).toEqual([])
  })

  it('says nothing where Russian shows the English, which follows English on its own', () => {
    const live = payload(home(hero({ href: '/about', name: 'Proof App' })), home(hero({ href: '/about', name: 'Proof App' })))
    const next = payload(home(hero({ href: '/work/proof', name: 'Proof' })), home(hero({ href: '/work/proof', name: 'Proof' })))
    expect(translationDrift(live, next)).toEqual([])
  })

  it('says nothing when the new English is what the Russian already says', () => {
    const live = payload(home(hero({ title: 'Next.js 14' })), home(hero({ title: 'Next.js' })))
    const next = payload(home(hero({ title: 'Next.js' })), home(hero({ title: 'Next.js' })))
    expect(translationDrift(live, next)).toEqual([])
  })

  it('follows a block by its id when it moves, and skips blocks that are new or gone', () => {
    const live = payload(
      { pages: [{ slug: 'home', blocks: [hero({ title: 'Old' }), hero({ title: 'Gone' }, 'b2')] }] },
      { pages: [{ slug: 'home', blocks: [hero({ title: 'Старое' }), hero({ title: 'Ушло' }, 'b2')] }] },
    )
    const next = payload(
      { pages: [{ slug: 'about', blocks: [hero({ title: 'Brand new' }, 'b3'), hero({ title: 'New' })] }] },
      { pages: [{ slug: 'about', blocks: [hero({ title: 'Новый' }, 'b3'), hero({ title: 'Старое' })] }] },
    )
    expect(translationDrift(live, next).map((unit) => [unit.where, unit.places.map((place) => place.path)])).toEqual([
      ['about/hero', ['title']],
    ])
  })

  it('reads lists by position, as a translation overlays them', () => {
    const items = (one: string, two: string) => ({ items: [{ label: one }, { label: two }] })
    const live = payload(home(hero(items('One', 'Two'))), home(hero(items('Один', 'Два'))))
    const next = payload(home(hero(items('One', 'Second'))), home(hero(items('Один', 'Два'))))
    expect(translationDrift(live, next)[0]?.places.map((place) => place.path)).toEqual(['items[1].label'])
  })

  it('compares only text', () => {
    const live = payload(home(hero({ count: 3, on: true })), home(hero({ count: 30, on: false })))
    const next = payload(home(hero({ count: 4, on: false })), home(hero({ count: 30, on: false })))
    expect(translationDrift(live, next)).toEqual([])
  })

  it('reads collection entries and pages’ search listings', () => {
    const entry = (role: string) => ({ experience: [{ id: 'e1', slug: 'fendr', data: { role } }] })
    const seo = (title: string, ru: string) => [{ slug: 'about', seo: { en: { title }, ru: { title: ru } }, blocks: [] }]
    const live = payload({ collections: entry('Engineer'), pages: seo('About', 'Обо мне') }, { collections: entry('Инженер'), pages: seo('About', 'Обо мне') })
    const next = payload(
      { collections: entry('Senior Engineer'), pages: seo('About me', 'Обо мне') },
      { collections: entry('Инженер'), pages: seo('About me', 'Обо мне') },
    )
    expect(translationDrift(live, next).map((unit) => unit.where)).toEqual(['(experience)/fendr', 'about/(search listing)'])
  })

  it('says nothing of a Lab page, which Russian doesn’t carry, even where an old version had it', () => {
    const lab = (title: string) => [{ slug: 'lab/thermal', seo: { en: { title }, ru: { title: 'Тепло' } }, blocks: [hero({ title }, 'b9')] }]
    const live = payload({ pages: lab('Thermal') }, { pages: [{ slug: 'lab/thermal', blocks: [hero({ title: 'Тепло' }, 'b9')] }] })
    const next = payload({ pages: lab('Heat Island Sandbox') }, {})
    expect(translationDrift(live, next)).toEqual([])
  })

  it('names a post written in Russian, and not one whose English stands in under /ru', () => {
    const post = (title: string, lang: string) => ({ posts: [{ id: 'p1', slug: 'baked', data: { title, lang } }] })
    const english = payload({ collections: post('Old', 'en') }, { collections: post('Old', 'en') })
    const englishNext = payload({ collections: post('New', 'en') }, { collections: post('New', 'en') })
    expect(translationDrift(english, englishNext)).toEqual([])

    const russian = payload({ collections: post('Old', 'en') }, { collections: post('Старое', 'ru') })
    const russianNext = payload({ collections: post('New', 'en') }, { collections: post('Старое', 'ru') })
    expect(translationDrift(russian, russianNext).map((unit) => unit.where)).toEqual(['(posts)/baked'])
  })

  it('finds nothing to compare on a first publish, or in a payload of another shape', () => {
    const next = payload(home(hero({ title: 'New' })), home(hero({ title: 'Новое' })))
    expect(translationDrift(undefined, next)).toEqual([])
    expect(translationDrift({}, next)).toEqual([])
    expect(translationDrift({ locales: { en: null } }, next)).toEqual([])
  })
})

describe('driftReport', () => {
  const live = payload(home(hero({ title: 'Old', lead: 'Lead' })), home(hero({ title: 'Старое', lead: 'Лид' })))
  const next = payload(home(hero({ title: 'New', lead: 'Lead 2' })), home(hero({ title: 'Старое', lead: 'Лид' })))

  it('says which blocks Russian may be behind in, and what it still says', () => {
    expect(driftReport(live, next, '40')).toEqual([
      'Russian may be behind English in 2 place(s): English changed since version 40, and Russian did not. The release goes on.',
      '  home/hero (ru)',
      '    title: "Old" -> "New"; still "Старое"',
      '    lead: "Lead" -> "Lead 2"; still "Лид"',
    ])
  })

  it('says nothing when nothing fell behind', () => {
    expect(driftReport(next, next, '40')).toEqual([])
  })

  it('cuts a long list short, and long text too', () => {
    const many = (word: string) => ({ items: Array.from({ length: 8 }, (_, index) => `${word} ${index} ${'x'.repeat(80)}`) })
    const lines = driftReport(payload(home(hero(many('a'))), home(hero(many('б')))), payload(home(hero(many('c'))), home(hero(many('б')))), '1')
    expect(lines).toHaveLength(2 + 5 + 1)
    expect(lines.at(-1)).toBe('    and 3 more')
    expect(lines[2]!.length).toBeLessThan(220)
  })

  it('reports its own failure as a line, and never throws', () => {
    const hostile = { get locales() { throw new Error('boom') } }
    expect(driftReport(hostile, next, '40')).toEqual(['Could not compare the translations (boom). The release goes on.'])
  })
})
