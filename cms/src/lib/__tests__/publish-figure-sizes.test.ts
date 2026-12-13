import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

/** A case-study figure's size, from the media library to the published snapshot. */
const pg = vi.hoisted(() => ({ db: null as PGlite | null }))

vi.mock('@/lib/db', () => {
  const query = async (sql: string, params?: unknown[]) => (await pg.db!.query(sql, params)).rows
  return { query, queryOne: async (sql: string, params?: unknown[]) => (await query(sql, params))[0] }
})

const MIGRATIONS = join(process.cwd(), '..', 'db', 'migrations')
const { buildPublication } = await import('../publish')

const sql = async <T = Record<string, unknown>>(text: string, params?: unknown[]) =>
  (await pg.db!.query<T>(text, params)).rows

/** The figures of a page's case study, as one language publishes them. */
const figuresOf = (payload: Awaited<ReturnType<typeof buildPublication>>, locale: 'en' | 'ru', slug: string) => {
  if (!payload.ok) throw new Error(JSON.stringify(payload.problems))
  const page = payload.payload.locales[locale].pages.find((p) => p.slug === slug)
  const block = page?.blocks.find((b) => b.type === 'case_study')
  return (block?.content as { figures: Record<string, unknown>[] }).figures
}

beforeAll(async () => {
  pg.db = new PGlite()
  for (const migration of readdirSync(MIGRATIONS).filter((f) => f.endsWith('.sql')).sort()) {
    await pg.db.exec(readFileSync(join(MIGRATIONS, migration), 'utf8'))
  }
})

afterAll(async () => {
  await pg.db?.close()
})

const SITE_FILE = '/assets/case-studies/norav/validation-v1.webp'

/** A published page holding one case study with these English figures and Russian alt text. */
const study = async (slug: string, images: string[]) => {
  const [page] = await sql<{ id: string }>(`insert into pages (slug, status) values ($1, 'published') returning id`, [slug])
  const [block] = await sql<{ id: string }>(
    `insert into blocks (page_id, type, position, settings, is_visible) values ($1, 'case_study', 1, '{}', true) returning id`,
    [page!.id],
  )
  const figures = images.map((image, index) => ({ image, alt: `Figure ${index}` }))
  await sql(`insert into block_translations (block_id, locale, content, status) values ($1, 'en', $2, 'ready')`, [
    block!.id,
    JSON.stringify({ title: slug, figures }),
  ])
  await sql(`insert into block_translations (block_id, locale, content, status) values ($1, 'ru', $2, 'ready')`, [
    block!.id,
    JSON.stringify({ figures: figures.map((_, index) => ({ alt: `Рисунок ${index}` })) }),
  ])
}

describe('a case-study figure at publish', () => {
  it('carries a library file\'s measured size beside its URL, in every language', async () => {
    const [shot] = await sql<{ id: string }>(
      `insert into media (storage_key, url, mime, width, height)
       values ('shot.webp', 'https://store.test/shot.webp', 'image/webp', 1600, 1000) returning id`,
    )
    await study('work/library', [`media:${shot!.id}`])

    const built = await buildPublication()
    for (const locale of ['en', 'ru'] as const) {
      expect(figuresOf(built, locale, 'work/library')[0]).toMatchObject({
        image: 'https://store.test/shot.webp',
        width: 1600,
        height: 1000,
      })
    }
  })

  it('publishes the site\'s own captures and unmeasured files exactly as before, with no size', async () => {
    const [unmeasured] = await sql<{ id: string }>(
      `insert into media (storage_key, url, mime) values ('raw.webp', 'https://store.test/raw.webp', 'image/webp') returning id`,
    )
    await study('work/site', [SITE_FILE, `media:${unmeasured!.id}`])

    const built = await buildPublication()
    for (const locale of ['en', 'ru'] as const) {
      const figures = figuresOf(built, locale, 'work/site')
      expect(figures.map((figure) => figure.image)).toEqual([SITE_FILE, 'https://store.test/raw.webp'])
      for (const figure of figures) {
        expect(figure).not.toHaveProperty('width')
        expect(figure).not.toHaveProperty('height')
      }
    }
  })
})

describe('a work list card\'s picture at publish (S28)', () => {
  it('carries a library image\'s URL and measured size, in every language, and leaves the others as they were', async () => {
    const [shot] = await sql<{ id: string }>(
      `insert into media (storage_key, url, mime, width, height)
       values ('card.webp', 'https://store.test/card.webp', 'image/webp', 1600, 900) returning id`,
    )
    const [page] = await sql<{ id: string }>(`insert into pages (slug, status) values ('cards', 'published') returning id`)
    const [block] = await sql<{ id: string }>(
      `insert into blocks (page_id, type, position, settings, is_visible) values ($1, 'work_index', 1, '{"layout":"cards"}', true) returning id`,
      [page!.id],
    )
    const items = [{ page: 'work/library', image: `media:${shot!.id}` }, { page: 'work/site' }]
    await sql(`insert into block_translations (block_id, locale, content, status) values ($1, 'en', $2, 'ready')`, [
      block!.id,
      JSON.stringify({ sectionLabel: '', title: 'Products', intro: '', cardLabel: '', ctaLabel: 'Read', items }),
    ])
    await sql(`insert into block_translations (block_id, locale, content, status) values ($1, 'ru', $2, 'ready')`, [
      block!.id,
      JSON.stringify({ title: 'Продукты', ctaLabel: 'Читать' }),
    ])

    const built = await buildPublication()
    if (!built.ok) throw new Error(JSON.stringify(built.problems))
    for (const locale of ['en', 'ru'] as const) {
      const list = built.payload.locales[locale].pages.find((p) => p.slug === 'cards')!.blocks[0]!
      expect(list.settings).toEqual({ layout: 'cards' })
      expect((list.content as { items: unknown[] }).items).toEqual([
        { page: 'work/library', image: 'https://store.test/card.webp', width: 1600, height: 900 },
        { page: 'work/site' },
      ])
    }
  })
})

