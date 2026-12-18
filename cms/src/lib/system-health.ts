import { queryOne } from './db'
import { getStorage } from './storage'

/** What `/api/health` and the dashboard say about this deployment: posture, never content. */
export interface SystemHealth {
  database: 'reachable'
  migrations: number
  publishedVersion: number | null
  publishedAt: string | null
  storage: 'blob' | 'local'
}

/** Throws when the database can't be reached: the caller says so in its own way. */
export async function readSystemHealth(): Promise<SystemHealth> {
  const migrations = await queryOne<{ count: string }>(`select count(*)::text as count from schema_migrations`)
  const publication = await queryOne<{ version: string; published_at: string }>(
    `select version::text, published_at from publications order by publications.version desc limit 1`,
  )
  return {
    database: 'reachable',
    migrations: Number(migrations?.count ?? 0),
    publishedVersion: publication ? Number(publication.version) : null,
    publishedAt: publication?.published_at ?? null,
    storage: getStorage().kind,
  }
}
