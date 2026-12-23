import type { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { migratedPglite } from '@/test/pglite-db'

/** The drafts as a file: everything an editor wrote, on every migration's content. */
const pg = vi.hoisted(() => ({ db: null as PGlite | null }))

vi.mock('@/lib/db', async () => (await import('@/test/pglite-db')).dbOver(() => pg.db!))

const { exportDrafts } = await import('../drafts-export')

beforeAll(async () => {
  pg.db = await migratedPglite()
  await pg.db.query(`insert into redirects (from_path, to_path, note) values ('/old', '/about', 'moved')`)
  await pg.db.query(
    `insert into setting_translations (key, locale, value) values ('profile', 'ru', '{"headline":"Заголовок"}')
     on conflict (key, locale) do update set value = excluded.value`,
  )
  await pg.db.query(
    `insert into translation_reviews (unit_type, unit_id, locale, status) values ('setting', 'profile', 'ru', 'stale')
     on conflict (unit_type, unit_id, locale) do update set status = excluded.status`,
  )
})

afterAll(async () => {
  await pg.db?.close()
})

describe('exporting the drafts', () => {
  it('holds the redirects, the settings’ translations and what is behind, beside the content', async () => {
    const file = await exportDrafts(new Date('2026-12-23T10:00:00Z'))
    expect(file.exportedAt).toBe('2026-12-23T10:00:00.000Z')
    expect(file.pages.length).toBeGreaterThan(0)
    expect(file.redirects).toContainEqual(expect.objectContaining({ from_path: '/old', to_path: '/about', permanent: true, note: 'moved' }))
    expect(file.settings).toContainEqual(
      expect.objectContaining({ key: 'profile', translations: { ru: { headline: 'Заголовок' } } }),
    )
    expect(file.reviews).toContainEqual(expect.objectContaining({ unit_type: 'setting', unit_id: 'profile', locale: 'ru', status: 'stale' }))
  })
})
