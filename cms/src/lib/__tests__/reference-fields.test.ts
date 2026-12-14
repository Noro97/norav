import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { composerBlock } from '@norav/content-schema'
import { referenceLookup, referencePaths, resolveReferences, type ReferenceSources } from '../reference-fields'

const pg = vi.hoisted(() => ({ db: null as PGlite | null }))

vi.mock('@/lib/db', async () => (await import('@/test/pglite-db')).dbOver(() => pg.db!))

const MIGRATIONS = join(process.cwd(), '..', 'db', 'migrations')
const { buildPublication } = await import('../publish')

const sql = async <T = Record<string, unknown>>(text: string, params?: unknown[]) =>
  (await pg.db!.query<T>(text, params)).rows

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`

const sources: ReferenceSources = {
  pages: [
    {
      id: id(1),
      slug: 'work',
      seo: { en: { title: 'Work — Norayr Avetisyan', description: 'What I built.' }, ru: { title: 'Работы — Норайр Аветисян' } },
    },
    { id: id(2), slug: 'home', seo: {} },
    { id: id(3), slug: 'site', seo: {} },
  ],
  posts: [
    {
      id: id(4),
      slug: 'baked-content',
      cover: 'media:00000000-0000-4000-8000-000000000099',
      translations: { en: { title: 'Baked content', excerpt: 'Why the site reads a file.' } },
    },
  ],
  entries: [
    { id: id(5), collection: 'navigation', slug: 'work', data: { page: 'work', external: '' }, translations: { en: { label: 'Work' }, ru: { label: 'Работы' } } },
    { id: id(6), collection: 'navigation', slug: 'cv', data: { page: '', external: '/cv' }, translations: { en: { label: 'CV' } } },
    {
      id: id(8),
      collection: 'navigation',
      slug: 'odd',
      data: { page: '', external: 'javascript:alert(1)' },
      translations: { en: { label: 'Odd' } },
    },
    {
      id: id(7),
      collection: 'lab',
      slug: 'thermal',
      data: { href: '/lab/#thermal', poster: '/lab/thermal.webp' },
      translations: { en: { title: 'Thermal', line: 'Heat as a map.' } },
    },
  ],
}

describe('what a reference’s card says', () => {
  it('reads a page’s name from its search title and its description in the language, falling back to English', () => {
    const ru = referenceLookup(sources, 'ru')
    expect(ru('page', id(1))).toEqual({ title: 'Работы', text: 'What I built.', href: '/work', image: '' })
    expect(ru('page', id(2))).toMatchObject({ title: 'home', href: '/' })
  })

  it('never makes a card of the footer page, which has no address', () => {
    expect(referenceLookup(sources, 'en')('page', id(3))).toBeUndefined()
  })

  it('gives a post with no translation its English card', () => {
    expect(referenceLookup(sources, 'ru')('post', id(4))).toEqual({
      title: 'Baked content',
      text: 'Why the site reads a file.',
      href: '/writing/baked-content',
      image: 'media:00000000-0000-4000-8000-000000000099',
    })
  })

  it('takes a row’s title, line, address and picture from what its collection says a card shows', () => {
    const en = referenceLookup(sources, 'en')
    expect(en('entry', id(7))).toEqual({ title: 'Thermal', text: 'Heat as a map.', href: '/lab/#thermal', image: '/lab/thermal.webp' })
    expect(referenceLookup(sources, 'ru')('entry', id(5))).toMatchObject({ title: 'Работы', href: '/work' })
    expect(en('entry', id(6))).toMatchObject({ title: 'CV', href: '/cv' })
  })

  it('gives a row whose address is no link a card that leads nowhere', () => {
    expect(referenceLookup(sources, 'en')('entry', id(8))).toMatchObject({ title: 'Odd', href: '' })
  })

  it('knows where the Composer keeps references, columns included', () => {
    expect([...referencePaths(composerBlock.form)].sort()).toEqual([
      'parts.*.cards.*.ref',
      'parts.*.left.*.cards.*.ref',
      'parts.*.right.*.cards.*.ref',
    ])
  })

  it('swaps whole references for cards, reports the ones that name nothing, and leaves other text alone', () => {
    const content = {
      parts: [{ kind: 'cards', cards: [{ ref: `page:${id(1)}` }, { ref: `post:${id(9)}` }, { title: `See page:${id(1)}` }] }],
    }
    const { value, missing } = resolveReferences(content, referenceLookup(sources, 'en'), new Set(['parts.*.cards.*.ref']))
    const cards = (value as typeof content).parts[0]!.cards
    expect(cards[0]!.ref).toEqual({ ref: `page:${id(1)}`, kind: 'page', title: 'Work', text: 'What I built.', href: '/work', image: '' })
    expect(cards[1]!.ref).toBe(`post:${id(9)}`)
    expect(cards[2]!.title).toBe(`See page:${id(1)}`)
    expect(missing).toEqual([{ path: 'parts.0.cards.1.ref', kind: 'post' }])
  })

  it('makes a card that came in already resolved again from its id', () => {
    const stale = { ref: `page:${id(1)}`, kind: 'page', title: 'Old title', text: '', href: '/old', image: '' }
    const { value } = resolveReferences({ card: stale }, referenceLookup(sources, 'en'), new Set(['card']))
    expect((value as { card: { title: string; href: string } }).card).toMatchObject({ title: 'Work', href: '/work' })
  })

  it('leaves words that happen to read like a reference alone', () => {
    const content = { heading: `page:${id(1)}`, cards: [{ ref: `page:${id(1)}` }] }
    const { value, missing } = resolveReferences(content, referenceLookup(sources, 'en'), new Set(['cards.*.ref']))
    expect((value as { heading: unknown }).heading).toBe(`page:${id(1)}`)
    expect((value as typeof content).cards[0]!.ref).toMatchObject({ title: 'Work' })
    expect(missing).toEqual([])
  })
})

describe('a Composer card at publish', () => {
  beforeAll(async () => {
    pg.db = new PGlite()
    for (const migration of readdirSync(MIGRATIONS).filter((f) => f.endsWith('.sql')).sort()) {
      await pg.db.exec(readFileSync(join(MIGRATIONS, migration), 'utf8'))
    }
  })

  afterAll(async () => {
    await pg.db?.close()
  })

  const composerOn = async (slug: string, cards: unknown[]) => {
    const [page] = await sql<{ id: string }>(`insert into pages (slug, status) values ($1, 'published') returning id`, [slug])
    const [block] = await sql<{ id: string }>(
      `insert into blocks (page_id, type, position, settings, is_visible) values ($1, 'composer', 1, '{}', true) returning id`,
      [page!.id],
    )
    await sql(`insert into block_translations (block_id, locale, content, status) values ($1, 'en', $2, 'ready')`, [
      block!.id,
      JSON.stringify({ parts: [{ kind: 'cards', cardColumns: '2', cards }] }),
    ])
  }

  it('publishes the card of a published page in each language', async () => {
    const [target] = await sql<{ id: string }>(
      `insert into pages (slug, status, seo) values ('built', 'published', $1) returning id`,
      [JSON.stringify({ en: { title: 'Built' }, ru: { title: 'Сделано' } })],
    )
    await composerOn('cards-ok', [{ ref: `page:${target!.id}` }])

    const built = await buildPublication()
    if (!built.ok) throw new Error(JSON.stringify(built.problems))
    for (const [locale, title] of [['en', 'Built'], ['ru', 'Сделано']] as const) {
      const block = built.payload.locales[locale].pages.find((p) => p.slug === 'cards-ok')?.blocks[0]
      const card = (block?.content as { parts: { cards: { ref: unknown }[] }[] }).parts[0]!.cards[0]!
      expect(card.ref).toMatchObject({ kind: 'page', title, href: '/built' })
    }
  })

  it('refuses a card that points at a draft page, with the path to fix', async () => {
    const [draft] = await sql<{ id: string }>(`insert into pages (slug, status) values ('unfinished', 'draft') returning id`)
    await composerOn('cards-broken', [{ ref: `page:${draft!.id}` }])

    const built = await buildPublication()
    expect(built.ok).toBe(false)
    if (built.ok) return
    expect(built.problems).toContainEqual(
      expect.objectContaining({ page: 'cards-broken', path: 'parts.0.cards.0.ref', message: expect.stringMatching(/not published/) }),
    )
  })
})
