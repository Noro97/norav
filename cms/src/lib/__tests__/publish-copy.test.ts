import type { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { getBlockDefinition, labIndexBlock } from '@norav/content-schema'
import { migratedPglite } from '@/test/pglite-db'

/**
 * Copying a version back into the drafts, on every migration's content: the
 * real pages, collections and settings, with a library file added that
 * publish decorates with a focal point, alt text and a poster.
 */
const pg = vi.hoisted(() => ({ db: null as PGlite | null }))

vi.mock('@/lib/db', async () => (await import('@/test/pglite-db')).dbOver(() => pg.db!))

const { buildPublication } = await import('../publish')
const { publishDrafts } = await import('../publish-run')
const { copyIntoDrafts, planCopy } = await import('../publish-copy')

const sql = async <T = Record<string, unknown>>(text: string, params?: unknown[]) =>
  (await pg.db!.query<T>(text, params)).rows

let owner: string
let v1: { version: number; checksum: string }
let photo: string
let figureBlock: string
let heroBlock: string

const draftsChecksum = async () => {
  const built = await buildPublication()
  if (!built.ok) throw new Error(JSON.stringify(built.problems.slice(0, 3)))
  return built.checksum
}
const heroText = async (locale: string) =>
  (await sql<{ content: Record<string, unknown> }>(
    `select content from block_translations where block_id = $1 and locale = $2`,
    [heroBlock, locale],
  ))[0]?.content

beforeAll(async () => {
  pg.db = await migratedPglite()
  owner = (await sql<{ id: string }>(`insert into admin_users (email, password_hash) values ('owner@test', 'x') returning id`))[0]!.id

  photo = (
    await sql<{ id: string }>(
      `insert into media (storage_key, url, mime, focal_x, focal_y, alt, name, width, height)
       values ('desk.jpg', 'https://store.test/desk.jpg', 'image/jpeg', 0.3, 0.6, $1, 'Desk', 1600, 900) returning id`,
      [JSON.stringify({ en: 'A desk', ru: 'Стол' })],
    )
  )[0]!.id
  const [page] = await sql<{ id: string }>(`insert into pages (slug, status) values ('copy-check', 'published') returning id`)
  figureBlock = (
    await sql<{ id: string }>(
      `insert into blocks (page_id, type, position, anchor_id) values ($1, 'case_study', 1000, 'copy-check') returning id`,
      [page!.id],
    )
  )[0]!.id
  await sql(`insert into block_translations (block_id, locale, content, status) values ($1, 'en', $2, 'ready'), ($1, 'ru', $3, 'ready')`, [
    figureBlock,
    JSON.stringify({ title: 'Copy check', description: 'A figure from the library.', figures: [{ image: `media:${photo}`, alt: 'A desk by a window', caption: 'On the desk' }] }),
    JSON.stringify({ title: 'Проверка копии' }),
  ])
  heroBlock = (
    await sql<{ id: string }>(
      `select b.id from blocks b join pages p on p.id = b.page_id
        where p.slug = 'about' and b.type = 'cta_banner' and b.deleted_at is null limit 1`,
    )
  )[0]!.id

  const published = await publishDrafts({ actorId: owner, note: 'v1' })
  if (!published.ok) throw new Error(JSON.stringify(published))
  v1 = { version: published.version, checksum: published.checksum }
})

afterAll(async () => {
  await pg.db?.close()
})

describe('copy into drafts', () => {
  it('puts the whole site back as the version had it, so publishing again gives the same version', async () => {
    const hero = (await heroText('en'))!
    await sql(`update block_translations set content = $2 where block_id = $1 and locale = 'en'`, [
      heroBlock,
      JSON.stringify({ ...hero, title: 'A line written after the version.' }),
    ])
    await sql(`update block_translations set content = '{}' where block_id = $1 and locale = 'ru'`, [figureBlock])
    await sql(`update blocks set deleted_at = now() where id = $1`, [figureBlock])
    await sql(`update settings set value = jsonb_set(value, '{name}', '"Someone else"') where key = 'profile'`)
    await sql(`update pages set status = 'draft' where slug = 'about'`)
    await sql(`update pages set canonical = '/work', noindex = true, in_sitemap = false where slug = 'copy-check'`)
    expect(await draftsChecksum()).not.toBe(v1.checksum)

    const copied = await copyIntoDrafts({ version: v1.version, scope: { kind: 'site' }, actorId: owner })
    if (!copied.ok) throw new Error(JSON.stringify(copied))

    expect(copied.report).toMatchObject({ version: v1.version, skipped: [] })
    expect(copied.report.sections).toBeGreaterThan(10)
    expect(await draftsChecksum()).toBe(v1.checksum)
    expect((await sql(`select canonical, noindex, in_sitemap from pages where slug = 'copy-check'`))[0]).toEqual({
      canonical: '',
      noindex: false,
      in_sitemap: true,
    })
    // Nothing was published: the site still shows version 1.
    const [latest] = await sql<{ version: number }>(`select max(version)::int as version from publications`)
    expect(latest!.version).toBe(v1.version)
  })

  it('stores files by id, without what publish added beside them, and only what Russian says differently', async () => {
    const [en] = await sql<{ content: { figures: Record<string, unknown>[] } }>(
      `select content from block_translations where block_id = $1 and locale = 'en'`,
      [figureBlock],
    )
    const [figure] = en!.content.figures
    expect(figure).toMatchObject({ image: `media:${photo}`, caption: 'On the desk' })
    expect(figure).not.toHaveProperty('imageFocus')
    expect(figure).not.toHaveProperty('imageAlt')
    expect(figure).not.toHaveProperty('width')

    const [ru] = await sql<{ content: unknown }>(
      `select content from block_translations where block_id = $1 and locale = 'ru'`,
      [figureBlock],
    )
    expect(ru!.content).toEqual({ title: 'Проверка копии' })
  })

  it('keeps what it replaced as a revision, so a copy can be undone', async () => {
    const revisions = await sql<{ data: { title?: string } }>(
      `select data from revisions where entity_type = 'block' and entity_id = $1 and locale = 'en' order by id desc`,
      [heroBlock],
    )
    expect(revisions[0]!.data.title).toBe('A line written after the version.')
  })

  it('copies one section and leaves the rest of the drafts alone', async () => {
    const hero = (await heroText('en'))!
    await sql(`update block_translations set content = $2 where block_id = $1 and locale = 'en'`, [
      heroBlock,
      JSON.stringify({ ...hero, title: 'Kept.' }),
    ])
    await sql(`update block_translations set content = jsonb_set(content, '{title}', '"Changed"') where block_id = $1 and locale = 'en'`, [
      figureBlock,
    ])

    const copied = await copyIntoDrafts({ version: v1.version, scope: { kind: 'section', blockId: figureBlock }, actorId: owner })
    expect(copied).toMatchObject({ ok: true, report: { sections: 1, pages: 0 } })
    expect((await heroText('en'))!.title).toBe('Kept.')
    const [figure] = await sql<{ title: string }>(
      `select content ->> 'title' as title from block_translations where block_id = $1 and locale = 'en'`,
      [figureBlock],
    )
    expect(figure!.title).toBe('Copy check')
  })

  it('discards a page’s drafts back to the live version, hiding a section the live page lacks', async () => {
    const [page] = await sql<{ id: string }>(`select id from pages where slug = 'copy-check'`)
    const [added] = await sql<{ id: string }>(
      `insert into blocks (page_id, type, position) values ($1, 'cta_banner', 5000) returning id`,
      [page!.id],
    )
    const plan = await planCopy('live', { kind: 'page', slug: 'copy-check' })
    expect(plan).toMatchObject({ live: true })

    const discarded = await copyIntoDrafts({ version: 'live', scope: { kind: 'page', slug: 'copy-check' }, actorId: owner })
    expect(discarded).toMatchObject({ ok: true, report: { pages: 1, hidden: 1 } })
    const [row] = await sql<{ is_visible: boolean }>(`select is_visible from blocks where id = $1`, [added!.id])
    expect(row!.is_visible).toBe(false)
  })

  it('skips a section whose kind no longer exists, and says so', async () => {
    const [stored] = await sql<{ payload: { locales: Record<string, { pages: { slug: string; blocks: unknown[] }[] }> } }>(
      `select payload from publications where version = $1`,
      [v1.version],
    )
    const payload = stored!.payload
    for (const doc of Object.values(payload.locales)) {
      const page = doc.pages.find((candidate) => candidate.slug === 'copy-check')!
      page.blocks.push({ id: '7d1f0f5e-1111-4222-8333-944455556666', type: 'retired_kind', anchorId: null, content: {}, settings: {} })
    }
    const [old] = await sql<{ version: number }>(
      `insert into publications (payload, locales, checksum) values ($1, array['en','ru'], 'sha256:old') returning version::int`,
      [JSON.stringify(payload)],
    )

    const copied = await copyIntoDrafts({ version: old!.version, scope: { kind: 'page', slug: 'copy-check' }, actorId: owner })
    if (!copied.ok) throw new Error(JSON.stringify(copied))
    expect(copied.report.skipped).toEqual([
      'A retired_kind section on /copy-check: that kind of section no longer exists.',
    ])
    expect(copied.report.sections).toBe(1)
    await sql(`delete from publications where version = $1`, [old!.version])
  })

  it('refuses a page the version doesn’t have', async () => {
    // Version 1 is the live one, so this is a discard of a page that was never published.
    expect(await copyIntoDrafts({ version: v1.version, scope: { kind: 'page', slug: 'nowhere' }, actorId: owner })).toEqual({
      ok: false,
      reason: 'not_in_version',
      message: "/nowhere isn't on the live site, so it has no published state to go back to.",
    })
    expect(await copyIntoDrafts({ version: 9999, scope: { kind: 'site' }, actorId: owner })).toEqual({
      ok: false,
      reason: 'not_found',
    })
  })
})

describe('the profile in Russian', () => {
  const ruProfile = async () => {
    const built = await buildPublication()
    if (!built.ok) throw new Error(JSON.stringify(built.problems.slice(0, 3)))
    const profile = (locale: 'en' | 'ru') => built.payload.locales[locale].settings.profile as Record<string, unknown>
    return { en: profile('en'), ru: profile('ru') }
  }
  const stored = async () =>
    (await sql<{ value: Record<string, unknown> }>(`select value from setting_translations where key = 'profile' and locale = 'ru'`))[0]
      ?.value

  it('publishes its words in the Russian copy, and the English everywhere it has none', async () => {
    await sql(`insert into setting_translations (key, locale, value) values ('profile', 'ru', $1)
               on conflict (key, locale) do update set value = excluded.value`, [
      JSON.stringify({ headline: 'Заголовок по-русски', email: 'not-a-word@example.test' }),
    ])
    const { en, ru } = await ruProfile()
    expect(ru.headline).toBe('Заголовок по-русски')
    expect(en.headline).not.toBe('Заголовок по-русски')
    // An address is the same in every language: a translation cannot change it.
    expect(ru.email).toBe(en.email)
    expect(ru.name).toBe(en.name)
  })

  it('falls back to the English for a field left empty', async () => {
    await sql(`update setting_translations set value = $1 where key = 'profile' and locale = 'ru'`, [JSON.stringify({ name: '' })])
    const { en, ru } = await ruProfile()
    expect(ru.name).toBe(en.name)
  })

  it('refuses a translation that would break the Russian metadata, naming the language', async () => {
    await sql(`update setting_translations set value = $1 where key = 'profile' and locale = 'ru'`, [
      JSON.stringify({ name: 'Имя'.repeat(70) }),
    ])
    const built = await buildPublication()
    expect(built.ok).toBe(false)
    if (built.ok) return
    expect(built.problems).toEqual([expect.objectContaining({ page: '(site settings)', block: 'profile', path: 'name', locale: 'ru' })])
  })

  it('comes back with the version it was published in, and goes when copying one from before it had words', async () => {
    await sql(`update setting_translations set value = $1 where key = 'profile' and locale = 'ru'`, [
      JSON.stringify({ headline: 'Заголовок по-русски' }),
    ])
    const published = await publishDrafts({ actorId: owner, note: 'with a Russian profile' })
    if (!published.ok) throw new Error(JSON.stringify(published))

    await sql(`update setting_translations set value = $1 where key = 'profile' and locale = 'ru'`, [
      JSON.stringify({ headline: 'Другой заголовок' }),
    ])
    const back = await copyIntoDrafts({ version: published.version, scope: { kind: 'site' }, actorId: owner })
    if (!back.ok) throw new Error(JSON.stringify(back))
    expect((await stored())?.headline).toBe('Заголовок по-русски')

    const before = await copyIntoDrafts({ version: v1.version, scope: { kind: 'site' }, actorId: owner })
    if (!before.ok) throw new Error(JSON.stringify(before))
    expect((await stored())?.headline).toBeUndefined()
    const { en, ru } = await ruProfile()
    expect(ru.headline).toBe(en.headline)
  })
})

describe('copying a whole version from before a page the site can’t do without', () => {
  it('leaves that page published', async () => {
    await sql(`insert into pages (slug, status) values ('site', 'published') on conflict (slug) do update set status = 'published'`)
    const [old] = await sql<{ version: number }>(
      `insert into publications (payload, locales, checksum)
       select jsonb_set(jsonb_set(payload,
                '{locales,en,pages}', (select jsonb_agg(p) from jsonb_array_elements(payload #> '{locales,en,pages}') p where p->>'slug' <> 'site')),
                '{locales,ru,pages}', (select jsonb_agg(p) from jsonb_array_elements(payload #> '{locales,ru,pages}') p where p->>'slug' <> 'site')),
              locales, 'before the footer'
         from publications where version = $1 returning version::int`,
      [v1.version],
    )
    const copied = await copyIntoDrafts({ version: old!.version, scope: { kind: 'site' }, actorId: owner })
    expect(copied).toMatchObject({ ok: true })
    expect(await sql(`select status from pages where slug = 'site'`)).toEqual([{ status: 'published' }])
  })
})

describe('copying back the Lab’s pages, which the Russian snapshot doesn’t carry', () => {
  let exhibit: string

  // As migration 0067 writes them on a site with content: the index and one exhibit's page.
  const addPage = async (slug: string, type: string, settings: Record<string, unknown>) => {
    const [page] = await sql<{ id: string }>(`insert into pages (slug, status) values ($1, 'published') returning id`, [slug])
    const [block] = await sql<{ id: string }>(
      `insert into blocks (page_id, type, position, settings) values ($1, $2, 1000, $3) returning id`,
      [page!.id, type, JSON.stringify(settings)],
    )
    await sql(`insert into block_translations (block_id, locale, content, status) values ($1, 'en', $2, 'ready')`, [
      block!.id,
      JSON.stringify(getBlockDefinition(type)!.defaults.content),
    ])
    return block!.id
  }

  beforeAll(async () => {
    await addPage('lab', 'lab_index', labIndexBlock.defaults.settings)
    exhibit = await addPage('lab/thermal', 'lab_exhibit', { exhibit: 'thermal' })
  })

  it('keeps a Russian line written for one of their sections when the whole site is copied back', async () => {
    const block = exhibit
    const published = await publishDrafts({ actorId: owner, note: 'with the Lab' })
    if (!published.ok) throw new Error(JSON.stringify(published))
    await sql(
      `insert into block_translations (block_id, locale, content, status) values ($1, 'ru', $2, 'ready')
       on conflict (block_id, locale) do update set content = excluded.content`,
      [block, JSON.stringify({ backLabel: 'Назад в Lab' })],
    )
    const copied = await copyIntoDrafts({ version: published.version, scope: { kind: 'site' }, actorId: owner })
    if (!copied.ok) throw new Error(JSON.stringify(copied))
    expect(copied.report.skipped).toEqual([])
    const [ru] = await sql<{ content: unknown }>(`select content from block_translations where block_id = $1 and locale = 'ru'`, [block])
    expect(ru!.content).toEqual({ backLabel: 'Назад в Lab' })
  })
})
