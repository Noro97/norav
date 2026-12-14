import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { PGlite } from '@electric-sql/pglite'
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

/** An in-memory PGlite with every migration in `db/migrations` applied, as the embedded database has. */
export async function migratedPglite(): Promise<PGlite> {
  const migrations = join(process.cwd(), '..', 'db', 'migrations')
  const db = new PGlite()
  for (const file of readdirSync(migrations).filter((name) => name.endsWith('.sql')).sort()) {
    await db.exec(readFileSync(join(migrations, file), 'utf8'))
  }
  return db
}

/** The hero as the committed snapshot has it: content every publish test can start from. */
export function snapshotHero(): Record<string, unknown> {
  const snapshot = JSON.parse(readFileSync(join(process.cwd(), '..', 'src', 'content', 'snapshot.en.json'), 'utf8'))
  return snapshot.pages.find((page: { slug: string }) => page.slug === 'home').blocks[0].content
}
