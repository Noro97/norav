import type { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { migratedPglite, snapshotHero } from '@/test/pglite-db'
import { getBlockDefinition } from '@norav/content-schema'
import { copyOf, untranslatedFields } from '../translation-warnings'

/** What the publish dialog says about translations, from the drafts on PGlite and two payloads. */
const pg = vi.hoisted(() => ({ db: null as PGlite | null }))
vi.mock('@/lib/db', async () => (await import('@/test/pglite-db')).dbOver(() => pg.db!))

const { translationWarnings } = await import('../translation-warnings')

const sql = async <T = Record<string, unknown>>(text: string, params?: unknown[]) =>
  (await pg.db!.query<T>(text, params)).rows

describe('untranslatedFields', () => {
  it('counts the worded English fields the translation leaves empty', () => {
    expect(
      untranslatedFields(
        { title: 'Hello there', sub: 'More words', items: [{ label: 'One' }, { label: 'Two' }] },
        { title: 'Привет', sub: '', items: [{ label: 'Один' }] },
      ),
    ).toBe(2)
  })

  it('leaves out addresses, ids, numbers and single letters, which stay as they are in every language', () => {
    expect(
      untranslatedFields(
        { href: '/work', mail: 'mailto:a@b.c', image: '0f8fad5b-d9cb-469f-a165-70867728950e', year: '2026', unit: 'K' },
        {},
      ),
    ).toBe(0)
  })
})

describe('copyOf', () => {
  it("keeps the hero's text fields and drops its emphasis choices, links and photo", () => {
    const hero = snapshotHero()
    const copy = copyOf(getBlockDefinition('hero')!.form, hero) as Record<string, unknown>
    expect(Object.keys(copy).sort()).toEqual(
      ['availability', 'eyebrow', 'headline', 'primaryLabel', 'secondaryLabel', 'sub'].sort(),
    )
    expect(copy.headline).toEqual([{ text: 'Interfaces at scale,' }, { text: 'and the systems under them.' }])
    expect(untranslatedFields(copy, {})).toBe(7)
  })

  it('leaves out what a Composer part held before its kind changed, which no one sees to translate', () => {
    const parts = [{ kind: 'heading', heading: 'Built from parts', size: 'large', body: 'Hello there world' }]
    const copy = copyOf(getBlockDefinition('composer')!.form, { parts })
    expect(copy).toEqual({ parts: [{ heading: 'Built from parts' }] })
    expect(untranslatedFields(copy, { parts: [{ heading: 'Из частей' }] })).toBe(0)
  })
})

describe('translationWarnings', () => {
  let heroId: string
  let entryId: string

  beforeAll(async () => {
    pg.db = await migratedPglite()
    const [page] = await sql<{ id: string }>(
      `insert into pages (slug, status, seo) values ('warned', 'published', $1) returning id`,
      [JSON.stringify({ en: { title: 'Warned page', description: 'A page with warnings' }, ru: { title: 'Страница' } })],
    )
    const [block] = await sql<{ id: string }>(
      `insert into blocks (page_id, type, position) values ($1, 'hero', 1000) returning id`,
      [page!.id],
    )
    heroId = block!.id
    const hero = snapshotHero()
    await sql(
      `insert into block_translations (block_id, locale, content, status) values ($1, 'en', $2, 'ready'), ($1, 'ru', '{}', 'stale')`,
      [heroId, JSON.stringify(hero)],
    )
    const [entry] = await sql<{ id: string }>(
      `insert into entries (collection, slug, position) values ('experience', 'warned-role', 99999) returning id`,
    )
    entryId = entry!.id
    await sql(
      `insert into entry_translations (entry_id, locale, data, status)
       values ($1, 'en', '{"role": "Engineer"}', 'ready'), ($1, 'ru', '{"role": "Инженер"}', 'stale')`,
      [entryId],
    )
  })

  afterAll(async () => {
    await pg.db?.close()
  })

  const mine = async (live: unknown = null, next: unknown = null) =>
    (await translationWarnings(live, next)).filter(
      (warning) =>
        (warning.area.kind === 'page' && warning.area.slug === 'warned') ||
        (warning.area.kind === 'collection' && warning.label === 'warned-role'),
    )

  it('names a stale, untranslated section and a stale row, and the search listing missing a field', async () => {
    const warnings = await mine()
    expect(warnings).toEqual([
      expect.objectContaining({
        id: `ru|block:${heroId}`,
        heading: '/warned',
        label: 'Hero',
        stale: true,
        untranslated: 7,
        drifted: 0,
      }),
      expect.objectContaining({ heading: '/warned', label: 'Search listing', stale: false, untranslated: 1 }),
      expect.objectContaining({
        id: `ru|entry:experience:${entryId}`,
        area: { kind: 'collection', key: 'experience' },
        stale: true,
        untranslated: 0,
      }),
    ])
  })

  it("adds where English moved on since the live version to the same section's line", async () => {
    const side = (title: string, ru: string) => ({
      locales: {
        en: { pages: [{ slug: 'warned', blocks: [{ id: heroId, type: 'hero', content: { title } }] }], collections: {} },
        ru: { pages: [{ slug: 'warned', blocks: [{ id: heroId, type: 'hero', content: { title: ru } }] }], collections: {} },
      },
    })
    const [hero] = await mine(side('Old', 'Старое'), side('New', 'Старое'))
    expect(hero).toMatchObject({ id: `ru|block:${heroId}`, stale: true, drifted: 1 })
  })
})
