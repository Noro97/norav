import type { PGlite } from '@electric-sql/pglite'
import type { Snapshot } from '@norav/content-schema'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { migratedPglite } from '@/test/pglite-db'

/**
 * A language's snapshot leaves out the pages vercel.json redirects in it: the
 * Lab is English only, so /ru/lab and everything under it go to /lab/, and the
 * Russian snapshot carries none of the Lab's pages. The `lab` rows stay, since
 * the footer's Lab teaser reads them on every Russian page.
 */
const pg = vi.hoisted(() => ({ db: null as PGlite | null }))

vi.mock('@/lib/db', async () => (await import('@/test/pglite-db')).dbOver(() => pg.db!))

const { isServedIn, servedPages } = await import('../served-pages')
const { assemblePublication } = await import('../publish')
const { danglingReferences } = await import('../publish-pages')

const isLab = (slug: string) => slug === 'lab' || slug.startsWith('lab/')

describe('isServedIn', () => {
  it('says the Lab’s pages have no Russian address, since vercel.json sends /ru/lab and all under it to /lab/', () => {
    for (const slug of ['lab', 'lab/thermal', 'lab/voice-booth']) {
      expect(isServedIn(slug, 'en'), slug).toBe(true)
      expect(isServedIn(slug, 'ru'), slug).toBe(false)
    }
  })

  it('keeps every other page in both languages, a slug that only starts with "lab" too', () => {
    for (const slug of ['home', 'work', 'work/proof', 'laboratory', 'work/lab', 'writing']) {
      expect(isServedIn(slug, 'en'), slug).toBe(true)
      expect(isServedIn(slug, 'ru'), slug).toBe(true)
    }
  })

  it('keeps `site`, the footer under every page, though vercel.json redirects /site', () => {
    expect(isServedIn('site', 'en')).toBe(true)
    expect(isServedIn('site', 'ru')).toBe(true)
  })

  it('keeps every page in English, the source, whose snapshot is the version’s list of pages', () => {
    for (const slug of ['automation', 'cv']) expect(isServedIn(slug, 'en'), slug).toBe(true)
  })
})

describe('servedPages', () => {
  it('leaves out what a language doesn’t serve and keeps the rest in order', () => {
    const pages = [{ slug: 'home' }, { slug: 'lab' }, { slug: 'lab/thermal' }, { slug: 'site' }, { slug: 'work' }]
    expect(servedPages(pages, 'ru').map((page) => page.slug)).toEqual(['home', 'site', 'work'])
    expect(servedPages(pages, 'en')).toEqual(pages)
  })
})

describe('danglingReferences', () => {
  const thermal = '11111111-1111-4111-8111-111111111111'
  const gone = '22222222-2222-4222-8222-222222222222'
  const card = (id: string) => ({ ref: `page:${id}`, kind: 'page', title: 't', text: '', href: '/x', image: '' })
  const doc = (slugs: string[], refs: string[]) =>
    ({
      pages: [
        ...slugs.map((slug) => ({ slug, seo: {}, blocks: [] })),
        { slug: 'home', seo: {}, blocks: [{ id: 'b', type: 'cards', anchorId: null, settings: {}, content: { items: refs.map(card) } }] },
      ],
      collections: {},
    }) as unknown as Snapshot
  const slugById = new Map([
    [thermal, 'lab/thermal'],
    [gone, 'work/old'],
  ])

  it('doesn’t count a page the language never carries as missing from it', () => {
    const payload = { locales: { en: doc(['lab/thermal'], [thermal]), ru: doc([], [thermal]) } }
    expect(danglingReferences(payload, slugById)).toEqual([])
  })

  it('still names a card that points at a page taken off the site, in each language', () => {
    const payload = { locales: { en: doc([], [gone]), ru: doc([], [gone]) } }
    expect(danglingReferences(payload, slugById).map((problem) => problem.locale)).toEqual(['en', 'ru'])
  })
})

describe('a publication, on every migration’s content and a Lab', () => {
  let snapshots: Record<string, Snapshot>
  const slugsIn = (locale: string) => snapshots[locale]!.pages.map((page) => page.slug)

  const sql = async <T = Record<string, unknown>>(text: string, params?: unknown[]) =>
    (await pg.db!.query<T>(text, params)).rows

  /** A published page with one section, as migrations 0067 and 0068 make the Lab's. */
  const page = async (slug: string, type: string, settings: object, content: object) => {
    const [made] = await sql<{ id: string }>(`insert into pages (slug, status) values ($1, 'published') returning id`, [slug])
    const [block] = await sql<{ id: string }>(
      `insert into blocks (page_id, type, position, settings, is_visible) values ($1, $2, 1000, $3, true) returning id`,
      [made!.id, type, JSON.stringify(settings)],
    )
    await sql(`insert into block_translations (block_id, locale, content, status) values ($1, 'en', $2, 'ready')`, [
      block!.id,
      JSON.stringify(content),
    ])
  }

  beforeAll(async () => {
    pg.db = await migratedPglite()
    await page('lab', 'lab_index', {}, {
      sectionLabel: 'Lab',
      title: 'Experiments I build to learn.',
      description: 'Simulations, 3D and games that run in the browser.',
      groups: { projects: 'Projects', games: 'Games' },
    })
    await page('lab/thermal', 'lab_exhibit', { exhibit: 'thermal' }, {
      backLabel: 'Lab',
      fullscreenLabel: 'Full screen',
      exitLabel: 'Exit full screen',
    })
    // At an address vercel.json sends on, as a page kept from before its redirect is.
    await sql(`insert into pages (slug, status) values ('automation', 'published') on conflict (slug) do update set status = 'published', deleted_at = null`)
    const [row] = await sql<{ id: string }>(
      `insert into entries (collection, slug, position, is_visible, data) values ('lab', 'thermal', 1, true, $1) returning id`,
      [JSON.stringify({ href: '/lab/thermal', poster: '/assets/lab/thermal-v2.webp', clip: '', group: 'projects' })],
    )
    await sql(`insert into entry_translations (entry_id, locale, data, status) values ($1, 'en', $2, 'ready')`, [
      row!.id,
      JSON.stringify({ title: 'Heat Island Sandbox', line: 'Which measure cools which street.' }),
    ])
    snapshots = (await assemblePublication()).payload.locales
  })

  afterAll(async () => {
    await pg.db?.close()
  })

  it('carries the Lab’s pages in English and none of them in Russian', () => {
    expect(slugsIn('en')).toEqual(expect.arrayContaining(['lab', 'lab/thermal']))
    expect(slugsIn('ru').filter(isLab)).toEqual([])
  })

  it('keeps every other page in Russian, in English’s order, the footer `site` among them', () => {
    expect(slugsIn('ru')).toEqual(slugsIn('en').filter((slug) => !isLab(slug)))
    expect(slugsIn('ru')).toEqual(expect.arrayContaining(['site', 'work', 'about']))
  })

  it('keeps in English a page vercel.json redirects there, since English lists the version’s pages', () => {
    expect(slugsIn('en')).toContain('automation')
  })

  it('keeps the `lab` rows in Russian, which the footer’s Lab teaser reads', () => {
    expect(snapshots.ru!.collections.lab?.map((row) => row.slug)).toEqual(['thermal'])
    expect(snapshots.en!.collections.lab?.map((row) => row.slug)).toEqual(['thermal'])
  })
})
