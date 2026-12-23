import { describe, expect, it, vi } from 'vitest'

/**
 * The route against an in-memory publications table. Only the two queries the
 * route makes are answered; anything else is a test that outgrew this stub.
 */
const published = [
  { version: 36, checksum: 'new-checksum', payload: { locales: { en: { hero: 'new' }, ru: { hero: 'новый' } } } },
]

vi.mock('@/lib/db', () => ({
  queryOne: async (sql: string, params?: unknown[]) => {
    if (sql.includes('where version = $1')) {
      const version = String(params?.[0])
      // As Postgres would for its bigint column.
      if (!/^\d{1,18}$/.test(version)) throw new Error(`invalid input syntax for type bigint: "${version}"`)
      return published.find((row) => row.version === Number(version))
    }
    return published[published.length - 1]
  },
}))

const { GET } = await import('../route')

const get = (search: string) => GET(new Request(`http://cms.test/api/public/content?${search}`))

describe('GET /api/public/content', () => {
  it('serves a document addressed by version and checksum as immutable', async () => {
    const response = await get('locale=en&v=36&c=new-checksum')
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ hero: 'new' })
    expect(response.headers.get('Cache-Control')).toContain('immutable')
  })

  it('refuses a checksum that does not match the version', async () => {
    // A laptop that recreated its database has handed out "v=36" before, with
    // other content. The stale copy a browser holds is addressed by the old
    // checksum, so it is never served for this one — and a request that names
    // both is answered only when they agree.
    const response = await get('locale=en&v=36&c=old-checksum')
    expect(response.status).toBe(404)
  })

  it('serves no version by its number alone, so what was taken down can’t be counted up to', async () => {
    expect((await get('locale=en&v=36')).status).toBe(404)
    expect((await get('locale=en&v=36&c=')).status).toBe(404)
  })

  it.each(['abc', '', '-1', '1.5', '1e3', '99999999999999999999'])('refuses v=%s without asking the database', async (version) => {
    expect((await get(`locale=en&v=${version}&c=new-checksum`)).status).toBe(404)
  })

  it('serves the latest with a short TTL when no version is asked for', async () => {
    const response = await get('locale=ru')
    expect(await response.json()).toEqual({ hero: 'новый' })
    expect(response.headers.get('Cache-Control')).not.toContain('immutable')
  })
})
