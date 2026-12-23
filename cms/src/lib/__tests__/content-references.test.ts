import type { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { migratedPglite } from '@/test/pglite-db'

const pg = vi.hoisted(() => ({ db: null as PGlite | null }))
vi.mock('@/lib/db', async () => (await import('@/test/pglite-db')).dbOver(() => pg.db!))

const { findUsage, replaceDeep, REFERENCE_SITES, repointReferences } = await import('../content-references')

const OLD = 'https://store/old.png'
const NEW = 'https://store/new.png'

describe('replaceDeep', () => {
  it('replaces a whole value, never a substring', () => {
    // Matching on substrings would rewrite '…/old.png?v=2' into something
    // broken, and worse, a longer URL that merely contains a shorter one.
    expect(replaceDeep(OLD, OLD, NEW)).toBe(NEW)
    expect(replaceDeep(`${OLD}?v=2`, OLD, NEW)).toBe(`${OLD}?v=2`)
  })

  it('reaches values nested in arrays of objects', () => {
    // The shape a bento block actually has: an array of tiles, each with its
    // own image, some of which are the file being replaced.
    const before = {
      tiles: [
        { slot: 0, image: OLD, title: 'One' },
        { slot: 1, image: 'https://store/other.png', title: 'Two' },
      ],
      illustrations: { badge: OLD, gamification: '' },
    }
    expect(replaceDeep(before, OLD, NEW)).toEqual({
      tiles: [
        { slot: 0, image: NEW, title: 'One' },
        { slot: 1, image: 'https://store/other.png', title: 'Two' },
      ],
      illustrations: { badge: NEW, gamification: '' },
    })
  })

  it('leaves everything that is not a string alone', () => {
    const before = { count: 4, on: true, missing: null, nested: [1, [2, [OLD]]] }
    expect(replaceDeep(before, OLD, NEW)).toEqual({
      count: 4,
      on: true,
      missing: null,
      nested: [1, [2, [NEW]]],
    })
  })
})

describe('REFERENCE_SITES', () => {
  it('covers the source rows, their translations, the share images and the settings', () => {
    // A file can be named by a block's settings, an entry's data, either
    // one's translated copy, a page's share image or the profile. Missing one
    // is a silent half-migration, or a delete that warns about nothing.
    expect(REFERENCE_SITES.map((site) => site.table)).toEqual([
      'blocks',
      'block_translations',
      'entries',
      'entry_translations',
      'pages',
      'settings',
    ])
    expect(REFERENCE_SITES.filter((site) => site.translated)).toHaveLength(2)
  })
})

describe('content in the Trash', () => {
  const sql = async <T = Record<string, unknown>>(text: string, params?: unknown[]) =>
    (await pg.db!.query<T>(text, params)).rows
  const idOf = async (text: string, params?: unknown[]) => (await sql<{ id: string }>(text, params))[0]!.id

  let file: { id: string; url: string }
  const usedBy = async () => (await findUsage([file])).get(file.id)

  beforeAll(async () => {
    pg.db = await migratedPglite()
  })
  afterAll(async () => {
    await pg.db?.close()
  })
  beforeEach(async () => {
    const key = `${crypto.randomUUID()}.png`
    const url = `https://files.test/${key}`
    file = { id: await idOf(`insert into media (storage_key, url, mime) values ($1, $2, 'image/png') returning id`, [key, url]), url }
  })

  it('still uses its files, and says that is where it is', async () => {
    const page = await idOf(`insert into pages (slug) values ('trash-check') returning id`)
    await sql(`insert into blocks (page_id, type, position, settings, deleted_at) values ($1, 'lab_teaser', 1, $2, now())`, [
      page,
      JSON.stringify({ plate: `media:${file.id}` }),
    ])
    await sql(`insert into entries (collection, slug, position, data, deleted_at) values ('lab', 'gone', 1, $1, now())`, [
      JSON.stringify({ poster: `media:${file.id}` }),
    ])
    await sql(`insert into posts (slug, cover, deleted_at) values ('old-post', $1, now())`, [`media:${file.id}`])

    expect(await usedBy()).toEqual([
      'lab · gone (in the Trash)',
      'post · old-post (in the Trash)',
      'trash-check · lab_teaser (in the Trash)',
    ])
  })

  it('counts a section as in the Trash when its page is', async () => {
    const page = await idOf(`insert into pages (slug, seo, deleted_at) values ('whole-page', $1, now()) returning id`, [
      JSON.stringify({ en: { ogImage: `media:${file.id}` } }),
    ])
    await sql(`insert into blocks (page_id, type, position, settings) values ($1, 'lab_teaser', 1, $2)`, [
      page,
      JSON.stringify({ plate: `media:${file.id}` }),
    ])
    expect(await usedBy()).toEqual(['whole-page · lab_teaser (in the Trash)', 'whole-page · share image (in the Trash)'])
  })

  it('follows a file to its new address, so what is restored shows the new one', async () => {
    const row = await idOf(
      `insert into entries (collection, slug, position, data, deleted_at) values ('lab', 'moved', 1, $1, now()) returning id`,
      [JSON.stringify({ poster: file.url })],
    )
    expect(await repointReferences(file.url, NEW)).toBe(1)
    expect((await sql<{ data: unknown }>(`select data from entries where id = $1`, [row]))[0]!.data).toEqual({ poster: NEW })
  })
})
