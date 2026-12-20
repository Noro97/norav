import type { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { adminRequest, migratedDatabase, params, read } from '@/test/routes'

/**
 * Translations through the real routes, on a real Postgres: what saving each
 * language does to a translation's status, what it is reviewed against, and
 * marking it reviewed. Only the session is faked; every query is scoped to
 * the rows the test made.
 */
const pg = vi.hoisted(() => ({ db: null as PGlite | null }))
const requireUser = vi.hoisted(() => vi.fn())

vi.mock('@/lib/db', async () => (await import('@/test/pglite-db')).dbOver(() => pg.db!))
vi.mock('@/lib/auth', () => ({ requireUser, clientIp: () => '127.0.0.1' }))

const { POST: createBlock } = await import('@/app/api/admin/blocks/route')
const { PATCH: patchBlock, DELETE: removeBlock } = await import('@/app/api/admin/blocks/[id]/route')
const { DELETE: purge } = await import('@/app/api/admin/trash/[kind]/[id]/route')
const { PATCH: patchEntry } = await import('@/app/api/admin/entries/[id]/route')
const { POST: createPost } = await import('@/app/api/admin/posts/route')
const { PATCH: patchPost } = await import('@/app/api/admin/posts/[id]/route')
const { PATCH: patchPage } = await import('@/app/api/admin/pages/[...slug]/route')
const setting = await import('@/app/api/admin/settings/[key]/route')
const reviewRoute = await import('@/app/api/admin/translations/review/route')
const { GET: matrixRoute } = await import('@/app/api/admin/translations/route')

const sql = async <T = Record<string, unknown>>(text: string, values?: unknown[]) =>
  (await pg.db!.query<T>(text, values)).rows

const PAGE = 'a5-translations'
const EN_SECTION = { title: 'Selected work', body: 'Things built for teams.', imageAlt: '', linkLabel: 'All work' }
const RU_SECTION = { title: 'Избранное', body: 'Сделано для команд.', linkLabel: 'Все работы' }

const version = async (table: 'blocks' | 'entries' | 'posts', id: string) =>
  (await sql<{ version: number }>(`select version from ${table} where id = $1`, [id]))[0]!.version

const call = {
  patchBlock: async (id: string, translations: unknown[]) =>
    read(
      await patchBlock(
        adminRequest(`/api/admin/blocks/${id}`, 'PATCH', { version: await version('blocks', id), translations }),
        params({ id }),
      ),
    ),
  patchEntry: async (id: string, translations: unknown[]) =>
    read(
      await patchEntry(
        adminRequest(`/api/admin/entries/${id}`, 'PATCH', { version: await version('entries', id), translations }),
        params({ id }),
      ),
    ),
  patchPost: async (id: string, body: Record<string, unknown>) =>
    read(
      await patchPost(
        adminRequest(`/api/admin/posts/${id}`, 'PATCH', { version: await version('posts', id), ...body }),
        params({ id }),
      ),
    ),
  patchPage: async (body: Record<string, unknown>) =>
    read(await patchPage(adminRequest(`/api/admin/pages/${PAGE}`, 'PATCH', body), params({ slug: [PAGE] }))),
  getSetting: async (key: string, locale?: string) =>
    read(await setting.GET(adminRequest(`/api/admin/settings/${key}${locale ? `?locale=${locale}` : ''}`), params({ key }))),
  putSetting: async (key: string, body: Record<string, unknown>, locale?: string) =>
    read(
      await setting.PUT(
        adminRequest(`/api/admin/settings/${key}${locale ? `?locale=${locale}` : ''}`, 'PUT', body),
        params({ key }),
      ),
    ),
  review: async (type: string, id: string, locale = 'ru') =>
    read(await reviewRoute.GET(adminRequest(`/api/admin/translations/review?type=${type}&id=${id}&locale=${locale}`))),
  mark: async (type: string, id: string, locale = 'ru') =>
    read(await reviewRoute.POST(adminRequest('/api/admin/translations/review', 'POST', { type, id, locale }))),
  matrix: async (query = '') => read(await matrixRoute(adminRequest(`/api/admin/translations${query}`))),
}

const sectionStatus = async (id: string) =>
  (await sql<{ status: string }>(`select status from block_translations where block_id = $1 and locale = 'ru'`, [id]))[0]?.status

const storedReview = async (type: string, id: string) =>
  (
    await sql<{ status: string | null; source: unknown; reviewed_at: string | null }>(
      `select status, source, reviewed_at::text from translation_reviews where unit_type = $1 and unit_id = $2 and locale = 'ru'`,
      [type, id],
    )
  )[0]

async function addSection(ru: Record<string, unknown> | null = RU_SECTION) {
  const created = await read(await createBlock(adminRequest('/api/admin/blocks', 'POST', { pageSlug: PAGE, type: 'projects_intro' })))
  const id = created.body.data.id as string
  await call.patchBlock(id, [{ locale: 'en', content: EN_SECTION }, ...(ru ? [{ locale: 'ru', content: ru }] : [])])
  return id
}

async function addEntry() {
  const [row] = await sql<{ id: string }>(
    `insert into entries (collection, slug, position, data) values ('navigation', 'a5-row', 900, '{"page":"/","external":""}') returning id`,
  )
  await sql(`insert into entry_translations (entry_id, locale, data, status) values ($1, 'en', $2, 'ready'), ($1, 'ru', $3, 'ready')`, [
    row!.id,
    JSON.stringify({ label: 'Writing' }),
    JSON.stringify({ label: 'Тексты' }),
  ])
  return row!.id
}

let owner = ''
let profileEn: Record<string, unknown> = {}
let profileVersion: string | null = null

beforeAll(async () => {
  pg.db = await migratedDatabase()
  const [user] = await sql<{ id: string }>(`insert into admin_users (email, password_hash) values ('owner@a5.test', 'x') returning id`)
  owner = user!.id
  requireUser.mockResolvedValue({ user: { id: owner } })
  const profile = await call.getSetting('profile')
  profileEn = profile.body.data.value
  profileVersion = profile.body.data.version
})

beforeEach(async () => {
  await sql(`delete from pages where slug = $1`, [PAGE])
  await sql(`insert into pages (slug, status) values ($1, 'published')`, [PAGE])
  await sql(`delete from entries where collection = 'navigation' and slug like 'a5-%'`)
  await sql(`delete from posts where slug like 'a5-%'`)
})

afterAll(async () => {
  await pg.db?.close()
})

describe('a section’s translation', () => {
  it('saved in Russian is ready, and remembers the English it was saved against', async () => {
    const id = await addSection()
    expect(await sectionStatus(id)).toBe('ready')
    const stored = await storedReview('block', id)
    expect(stored).toMatchObject({ status: null, source: EN_SECTION })
    expect(stored?.reviewed_at).toBeTruthy()

    const review = await call.review('block', id)
    expect(review.status).toBe(200)
    expect(review.body.data).toMatchObject({ cell: { state: 'ready', untranslated: 0, changes: [] }, base: null })
  })

  it('falls behind when the English changes, and lists what changed since the review', async () => {
    const id = await addSection()
    await call.patchBlock(id, [{ locale: 'en', content: { ...EN_SECTION, body: 'Tools built for small teams.' } }])
    expect(await sectionStatus(id)).toBe('stale')

    const review = await call.review('block', id)
    expect(review.body.data.cell).toMatchObject({
      state: 'stale',
      since: 'review',
      changeCount: 1,
      changes: [{ path: 'body', before: 'Things built for teams.', after: 'Tools built for small teams.' }],
    })
    expect(review.body.data.base).toEqual(EN_SECTION)
  })

  it('stays behind while the Russian is worked on, until it is marked reviewed', async () => {
    const id = await addSection()
    const changed = { ...EN_SECTION, body: 'Tools built for small teams.' }
    await call.patchBlock(id, [{ locale: 'en', content: changed }])
    const saved = await call.patchBlock(id, [{ locale: 'ru', content: { ...RU_SECTION, body: 'Инструменты для небольших команд.' } }])
    expect(saved.body.data.statuses.ru).toBe('stale')
    expect(await sectionStatus(id)).toBe('stale')

    const marked = await call.mark('block', id)
    expect(marked.status).toBe(200)
    expect(marked.body.data).toMatchObject({ cell: { state: 'ready', changes: [] }, base: null })
    expect(await sectionStatus(id)).toBe('ready')
    expect((await storedReview('block', id))?.source).toEqual(changed)
    const [logged] = await sql<{ action: string; entity_id: string; diff: Record<string, unknown> }>(
      `select action, entity_id::text, diff from audit_log where action = 'translation.review' and entity_id::text = $1`,
      [id],
    )
    expect(logged).toMatchObject({ action: 'translation.review', entity_id: id, diff: { unit: `block:${id}`, locale: 'ru' } })
  })

  it('holding text copied from English saves behind it', async () => {
    const id = await addSection()
    await call.patchBlock(id, [{ locale: 'ru', content: { ...RU_SECTION, title: EN_SECTION.title }, stale: true }])
    expect(await sectionStatus(id)).toBe('stale')
  })

  it('stays ready when the English is saved with the same words', async () => {
    const id = await addSection()
    await call.patchBlock(id, [{ locale: 'en', content: { ...EN_SECTION } }])
    expect(await sectionStatus(id)).toBe('ready')
  })

  it('saved in one go with new English, is ready against the new words; one already behind stays behind', async () => {
    const id = await addSection()
    const changed = { ...EN_SECTION, body: 'Tools built for small teams.' }
    const saved = await call.patchBlock(id, [
      { locale: 'en', content: changed },
      { locale: 'ru', content: { ...RU_SECTION, body: 'Инструменты для небольших команд.' } },
    ])
    expect(saved.body.data.statuses.ru).toBe('ready')
    expect((await storedReview('block', id))?.source).toEqual(changed)

    await call.patchBlock(id, [{ locale: 'en', content: { ...changed, title: 'Work' } }])
    const behind = await call.patchBlock(id, [
      { locale: 'en', content: { ...changed, title: 'Selected work, again' } },
      { locale: 'ru', content: { ...RU_SECTION, title: 'Снова избранное' } },
    ])
    expect(behind.body.data.statuses.ru).toBe('stale')
  })

  it('takes its review with it when the section is deleted for good', async () => {
    const id = await addSection()
    expect(await storedReview('block', id)).toBeTruthy()
    await removeBlock(adminRequest(`/api/admin/blocks/${id}`, 'DELETE'), params({ id }))
    const purged = await purge(adminRequest(`/api/admin/trash/section/${id}`, 'DELETE'), params({ kind: 'section', id }))
    expect(purged.status).toBe(200)
    expect(await storedReview('block', id)).toBeUndefined()
  })

  it('cannot be marked reviewed with no Russian, nor in the source language', async () => {
    const id = await addSection(null)
    const missing = await call.review('block', id)
    expect(missing.body.data.cell).toMatchObject({ state: 'missing', untranslated: 3 })
    expect((await call.mark('block', id)).status).toBe(409)
    expect((await call.mark('block', id, 'en')).status).toBe(422)
  })
})

describe('a row’s translation', () => {
  it('falls behind its English and is marked reviewed like a section', async () => {
    const id = await addEntry()
    const saved = await call.patchEntry(id, [{ locale: 'en', content: { label: 'Notes' } }])
    expect(saved.status).toBe(200)
    expect((await call.review('entry', id)).body.data.cell.state).toBe('stale')

    expect((await call.mark('entry', id)).body.data.cell.state).toBe('ready')
    const [row] = await sql<{ status: string }>(`select status from entry_translations where entry_id = $1 and locale = 'ru'`, [id])
    expect(row?.status).toBe('ready')
    expect((await storedReview('entry', id))?.source).toEqual({ label: 'Notes' })
  })
})

describe('a post in Russian', () => {
  async function addPost() {
    const created = await read(await createPost(adminRequest('/api/admin/posts', 'POST', { title: 'A5 post' })))
    const id = created.body.data.id as string
    await sql(`update posts set slug = 'a5-post' where id = $1`, [id])
    await call.patchPost(id, { locale: 'en', title: 'A5 post', excerpt: 'Lead', bodyHtml: '<p>Body</p>' })
    return id
  }

  it('is saved beside the English and is ready, against the English as it was', async () => {
    const id = await addPost()
    const saved = await call.patchPost(id, {
      translations: [{ locale: 'ru', title: 'Пост', excerpt: 'Вступление', bodyHtml: '<p>Текст</p>' }],
    })
    expect(saved.status).toBe(200)
    expect(saved.body.data.post.translations.ru).toMatchObject({ title: 'Пост', excerpt: 'Вступление', bodyHtml: '<p>Текст</p>' })
    expect(saved.body.data.post.translations.en.title).toBe('A5 post')
    expect(await storedReview('post', id)).toMatchObject({ status: 'ready', source: { title: 'A5 post', excerpt: 'Lead' } })
    expect((await call.review('post', id)).body.data.cell.state).toBe('ready')
  })

  it('falls behind when the English words change, not when its date does, and stays behind until reviewed', async () => {
    const id = await addPost()
    await call.patchPost(id, { translations: [{ locale: 'ru', title: 'Пост', excerpt: 'Вступление', bodyHtml: '<p>Текст</p>' }] })

    await call.patchPost(id, { tags: ['a5'] })
    expect((await storedReview('post', id))?.status).toBe('ready')

    await call.patchPost(id, { locale: 'en', title: 'A5 post, renamed' })
    const behind = await call.review('post', id)
    expect(behind.body.data.cell).toMatchObject({
      state: 'stale',
      changes: [{ path: 'title', before: 'A5 post', after: 'A5 post, renamed' }],
    })

    await call.patchPost(id, { translations: [{ locale: 'ru', title: 'Пост, новое имя' }] })
    expect((await storedReview('post', id))?.status).toBe('stale')
    expect((await call.mark('post', id)).body.data.cell.state).toBe('ready')
    expect((await storedReview('post', id))?.source).toMatchObject({ title: 'A5 post, renamed' })
  })

  it('saved in one go with new English, is ready against the new words', async () => {
    const id = await addPost()
    await call.patchPost(id, { translations: [{ locale: 'ru', title: 'Пост', excerpt: 'Вступление', bodyHtml: '<p>Текст</p>' }] })
    await call.patchPost(id, {
      locale: 'en',
      title: 'A5 post, renamed',
      translations: [{ locale: 'ru', title: 'Пост, новое имя' }],
    })
    expect(await storedReview('post', id)).toMatchObject({ status: 'ready', source: { title: 'A5 post, renamed' } })
  })

  it('has nothing to review before it has a title, and refuses a language sent twice', async () => {
    const id = await addPost()
    expect((await call.review('post', id)).body.data.cell.state).toBe('missing')
    expect((await call.mark('post', id)).body.error.code).toBe('nothing_to_review')
    const twice = await call.patchPost(id, {
      locale: 'en',
      title: 'Again',
      translations: [{ locale: 'en', title: 'Twice' }],
    })
    expect(twice.status).toBe(422)
  })
})

describe('a page’s search listing in Russian', () => {
  const pageId = async () => (await sql<{ id: string }>(`select id::text from pages where slug = $1`, [PAGE]))[0]!.id

  it('is ready once saved, behind once the English listing changes, and copied text is behind', async () => {
    const id = await pageId()
    await call.patchPage({ seo: { en: { title: 'Work', description: 'What I built' }, ru: { title: 'Работы', description: 'Что я сделал' } } })
    expect(await storedReview('seo', id)).toMatchObject({ status: 'ready', source: { title: 'Work', description: 'What I built' } })

    await call.patchPage({ seo: { en: { title: 'Work', description: 'What I built', ogImage: '' }, ru: { title: 'Работы', description: 'Что я сделал' } } })
    expect((await storedReview('seo', id))?.status).toBe('ready')

    await call.patchPage({ seo: { en: { title: 'Selected work', description: 'What I built' }, ru: { title: 'Работы', description: 'Что я сделал' } } })
    expect((await call.review('seo', id)).body.data.cell).toMatchObject({ state: 'stale', changes: [{ path: 'title', after: 'Selected work' }] })
    expect((await call.mark('seo', id)).body.data.cell.state).toBe('ready')

    await call.patchPage({
      seo: { en: { title: 'Selected work', description: 'What I built' }, ru: { title: 'Selected work', description: 'Что я сделал' } },
      seoCopied: ['ru'],
    })
    expect((await storedReview('seo', id))?.status).toBe('stale')
  })
})

describe('the profile in Russian', () => {
  beforeEach(async () => {
    await sql(`delete from setting_translations where key = 'profile'`)
    await sql(`delete from translation_reviews where unit_type = 'setting'`)
  })

  it('opens on the English, with nothing saved yet', async () => {
    const opened = await call.getSetting('profile', 'ru')
    expect(opened.status).toBe(200)
    expect(opened.body.data).toMatchObject({ key: 'profile', locale: 'ru', exists: false, version: null })
    expect(opened.body.data.value).toEqual(profileEn)
    expect(opened.body.data.source).toEqual(profileEn)
  })

  it('keeps only the words a reader sees: the rest stays the English', async () => {
    const saved = await call.putSetting(
      'profile',
      { version: null, value: { ...profileEn, headline: 'Заголовок', email: 'other@a5.test' } },
      'ru',
    )
    expect(saved.status).toBe(200)
    expect(saved.body.data.value).toMatchObject({ headline: 'Заголовок', email: profileEn.email })
    const [row] = await sql<{ value: Record<string, unknown> }>(`select value from setting_translations where key = 'profile' and locale = 'ru'`)
    expect(row?.value.headline).toBe('Заголовок')
    expect(row?.value).not.toHaveProperty('email')
    expect(await storedReview('setting', 'profile')).toMatchObject({ status: 'ready' })

    const reopened = await call.getSetting('profile', 'ru')
    expect(reopened.body.data).toMatchObject({ exists: true, version: saved.body.data.version })
    expect(reopened.body.data.value.headline).toBe('Заголовок')

    const late = await call.putSetting('profile', { version: null, value: { ...profileEn, headline: 'Другой' } }, 'ru')
    expect(late.status).toBe(409)
  })

  it('falls behind when the English words change, not when its address does', async () => {
    await call.putSetting('profile', { version: null, value: { ...profileEn, headline: 'Заголовок' } }, 'ru')

    const email = await call.putSetting('profile', { version: profileVersion, value: { ...profileEn, email: 'new@a5.test' } })
    expect(email.status).toBe(200)
    expect((await storedReview('setting', 'profile'))?.status).toBe('ready')

    const words = await call.putSetting('profile', {
      version: email.body.data.version,
      value: { ...profileEn, email: 'new@a5.test', headline: 'A new headline' },
    })
    expect(words.status).toBe(200)
    profileVersion = words.body.data.version
    profileEn = words.body.data.value
    expect((await call.review('setting', 'profile')).body.data.cell.state).toBe('stale')
    expect((await call.mark('setting', 'profile')).body.data.cell.state).toBe('ready')
  })

  it('has no translation for a setting without words a reader sees', async () => {
    expect((await call.getSetting('theme', 'ru')).status).toBe(404)
    expect((await call.review('setting', 'theme')).status).toBe(422)
  })
})

describe('the Translations screen', () => {
  it('lists the section, the post, the listing and the profile, and counts what needs work', async () => {
    const ready = await addSection()
    const missing = await addSection(null)
    const full = await call.matrix()
    expect(full.status).toBe(200)
    const items = full.body.data.items as { unit: { type: string; id: string }; group: string; cells: Record<string, { state: string }> }[]
    const find = (type: string, id: string) => items.find((item) => item.unit.type === type && item.unit.id === id)
    expect(find('block', ready)).toMatchObject({ group: `/${PAGE}`, cells: { ru: { state: 'ready' } } })
    expect(find('block', missing)?.cells.ru?.state).toBe('missing')
    expect(find('setting', 'profile')).toMatchObject({ group: 'Site', label: 'Profile' })
    expect(full.body.data.locales).toEqual(['ru'])

    const needing = items.filter((item) => Object.values(item.cells).some((cell) => cell.state !== 'ready')).length
    const counted = await call.matrix('?count')
    expect(counted.body.data).toEqual({ needsWork: full.body.data.needsWork })
    expect(full.body.data.needsWork).toBeGreaterThanOrEqual(needing)
  })

  it('leaves out the Lab’s pages, which no Russian address shows', async () => {
    await sql(`delete from pages where slug = 'lab/a5-check'`)
    const [page] = await sql<{ id: string }>(
      `insert into pages (slug, status, seo) values ('lab/a5-check', 'published', '{"en":{"title":"Check — Lab"}}') returning id`,
    )
    const [block] = await sql<{ id: string }>(
      `insert into blocks (page_id, type, position, settings) values ($1, 'lab_exhibit', 1000, '{"exhibit":"thermal"}') returning id`,
      [page!.id],
    )
    await sql(`insert into block_translations (block_id, locale, content, status) values ($1, 'en', $2, 'ready')`, [
      block!.id,
      JSON.stringify({ backLabel: 'Lab', fullscreenLabel: 'Full screen', exitLabel: 'Exit full screen' }),
    ])
    const translatable = await addSection(null)

    const items = (await call.matrix()).body.data.items as { unit: { id: string }; group: string }[]
    expect(items.filter((item) => item.group === '/lab/a5-check')).toEqual([])
    expect(items.some((item) => item.unit.id === translatable)).toBe(true)
  })

  it('refuses an id that names nothing translatable', async () => {
    expect((await call.review('block', 'not-a-uuid')).status).toBe(422)
    expect((await call.review('block', '00000000-0000-4000-8000-000000000000')).status).toBe(404)
  })
})
