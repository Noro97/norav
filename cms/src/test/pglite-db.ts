import type { PGlite } from '@electric-sql/pglite'
import { vi } from 'vitest'

type DbModule = typeof import('@/lib/db')

/**
 * `@/lib/db` answering from an in-memory PGlite, through the module's own
 * adapter, so a test's transactions behave as the embedded database's do.
 *
 *   vi.mock('@/lib/db', async () => (await import('@/test/pglite-db')).dbOver(() => pg.db!))
 *
 * `get` is read on every call, because the database opens in `beforeAll`,
 * after the mock is made.
 */
export async function dbOver(get: () => PGlite): Promise<Pick<DbModule, 'query' | 'queryOne' | 'withTransaction'>> {
  const { pgliteDb } = await vi.importActual<DbModule>('@/lib/db')
  const db = () => pgliteDb(get())
  const query = async <T>(sql: string, params?: unknown[]) => (await db().run(sql, params)) as T[]
  return {
    query,
    queryOne: async <T>(sql: string, params?: unknown[]) => (await query<T>(sql, params))[0],
    withTransaction: (fn) => db().transaction(fn),
  }
}
