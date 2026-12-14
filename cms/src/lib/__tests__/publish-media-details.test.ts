import type { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { migratedPglite } from '@/test/pglite-db'

/** A library file's focal point, poster and alt text, from the library to the published snapshot and the publish dialog. */
const pg = vi.hoisted(() => ({ db: null as PGlite | null }))

vi.mock('@/lib/db', async () => (await import('@/test/pglite-db')).dbOver(() => pg.db!))

const { buildPublication } = await import('../publish')
const { altWarnings } = await import('../media-alt')

const sql = async <T = Record<string, unknown>>(text: string, params?: unknown[]) =>
  (await pg.db!.query<T>(text, params)).rows

const file = async (key: string, mime: string, extra: { focal?: [number, number]; alt?: object; name?: string; poster?: string } = {}) =>
  (
    await sql<{ id: string }>(
      `insert into media (storage_key, url, mime, focal_x, focal_y, alt, name, poster_id)
       values ($1, $2, $3, $4, $5, $6, $7, $8) returning id`,
      [
        key,
        `https://store.test/${key}`,
        mime,
        extra.focal?.[0] ?? null,
        extra.focal?.[1] ?? null,
        JSON.stringify(extra.alt ?? {}),
        extra.name ?? '',
        extra.poster ?? null,
      ],
    )
  )[0]!.id

beforeAll(async () => {
  pg.db = await migratedPglite()
})

afterAll(async () => {
  await pg.db?.close()
})

describe('a library file at publish', () => {
  it("adds an image's focal point beside its URL, fills an empty poster, and leaves the rest as it was", async () => {
    const photo = await file('photo.jpg', 'image/jpeg', { focal: [0.3, 0.6], name: 'Desk', alt: { en: 'A desk' } })
    const still = await file('still.png', 'image/png', { alt: { en: 'A still', ru: 'Кадр' } })
    const clip = await file('clip.mp4', 'video/mp4', { poster: still })
    const share = await file('share.png', 'image/png', { focal: [0.5, 0.25], name: 'Share' })

    const [page] = await sql<{ id: string }>(`insert into pages (slug, status, seo) values ('library', 'published', $1) returning id`, [
      JSON.stringify({ en: { ogImage: `media:${share}` } }),
    ])
    const [block] = await sql<{ id: string }>(
      `insert into blocks (page_id, type, position, settings, is_visible) values ($1, 'case_study', 1, '{}', true) returning id`,
      [page!.id],
    )
    const figures = [{ image: `media:${photo}`, alt: 'Figure' }]
    await sql(`insert into block_translations (block_id, locale, content, status) values ($1, 'en', $2, 'ready')`, [
      block!.id,
      JSON.stringify({ title: 'Library', figures }),
    ])
    const [exhibit] = await sql<{ id: string }>(
      `insert into entries (collection, slug, position, data) values ('lab', 'clip-check', 1, $1) returning id`,
      [JSON.stringify({ href: '/lab/', poster: '', clip: `media:${clip}` })],
    )
    await sql(`insert into entry_translations (entry_id, locale, data, status) values ($1, 'en', $2, 'ready')`, [
      exhibit!.id,
      JSON.stringify({ title: 'Clip' }),
    ])

    const built = await buildPublication()
    if (!built.ok) throw new Error(JSON.stringify(built.problems))

    const published = built.payload.locales.en.pages.find((p) => p.slug === 'library')!
    const [figure] = (published.blocks[0]!.content as { figures: Record<string, unknown>[] }).figures
    expect(figure).toMatchObject({ image: 'https://store.test/photo.jpg', imageFocus: '30% 60%' })
    const card = built.payload.locales.en.collections.lab!.find((entry) => entry.slug === 'clip-check')!
    expect(card.data).toMatchObject({ clip: 'https://store.test/clip.mp4', poster: 'https://store.test/still.png' })
    expect(card.data).not.toHaveProperty('posterFocus')
    expect(card.data).toMatchObject({ posterAlt: 'A still' })
    expect(published.seo).toMatchObject({ en: { ogImage: 'https://store.test/share.png', ogImageFocus: '50% 25%' } })

    // The share image has no words beside it and none in the library; the
    // figure's own alt text covers it, and the poster has the library's.
    expect(await altWarnings(built.mediaUses)).toEqual([
      { id: share, name: 'Share', locales: ['en'], places: ['library · search listing'] },
    ])
  })

  it("puts the library's alt text where the content has none, per language, and warns where neither has any", async () => {
    const map = await file('map.png', 'image/png', { name: 'Map', alt: { ru: 'Карта' } })
    await sql(`insert into pages (slug, status, seo) values ('library-alt', 'published', $1)`, [
      JSON.stringify({ en: { ogImage: `media:${map}` }, ru: { ogImage: `media:${map}` } }),
    ])

    const built = await buildPublication()
    if (!built.ok) throw new Error(JSON.stringify(built.problems))

    const seo = built.payload.locales.ru.pages.find((p) => p.slug === 'library-alt')!.seo as Record<string, Record<string, unknown>>
    expect(seo.ru).toMatchObject({ ogImage: 'https://store.test/map.png', ogImageAlt: 'Карта' })
    expect(seo.en).not.toHaveProperty('ogImageAlt')
    expect((await altWarnings(built.mediaUses)).find((warning) => warning.id === map)).toEqual({
      id: map,
      name: 'Map',
      locales: ['en'],
      places: ['library-alt · search listing'],
    })
  })

  it('publishes a video whose poster is in the trash without the poster, rather than refusing', async () => {
    const still = await file('gone-still.png', 'image/png')
    const clip = await file('gone-clip.mp4', 'video/mp4', { poster: still })
    await sql(`update media set deleted_at = now() where id = $1`, [still])
    const [exhibit] = await sql<{ id: string }>(
      `insert into entries (collection, slug, position, data) values ('lab', 'clip-trashed', 2, $1) returning id`,
      [JSON.stringify({ href: '/lab/', poster: '', clip: `media:${clip}` })],
    )
    await sql(`insert into entry_translations (entry_id, locale, data, status) values ($1, 'en', $2, 'ready')`, [
      exhibit!.id,
      JSON.stringify({ title: 'Clip' }),
    ])

    const built = await buildPublication()
    if (!built.ok) throw new Error(JSON.stringify(built.problems))

    const card = built.payload.locales.en.collections.lab!.find((entry) => entry.slug === 'clip-trashed')!
    expect(card.data).toMatchObject({ clip: 'https://store.test/gone-clip.mp4', poster: '' })
  })
})
