import { assemblePublication, type PublicationPayload } from './publish'
import { queryOne } from './db'

/**
 * One version as it was published: what the history's compare, browse and
 * download read. `drafts` stands for what a publish would build now.
 */
export interface StoredPublication {
  version: number | 'drafts'
  publishedAt: string | null
  note: string | null
  checksum: string
  restoredFrom: number | null
  scope: { pages: string[]; posts: string[] } | null
  payload: PublicationPayload
}

/** `12`, or `drafts`. Anything else is not a version. */
export function parseVersion(value: string | null | undefined): number | 'drafts' | null {
  if (value === 'drafts') return 'drafts'
  const version = Number(value)
  return value && Number.isSafeInteger(version) && version > 0 ? version : null
}

export async function readPublication(version: number | 'drafts'): Promise<StoredPublication | null> {
  if (version === 'drafts') {
    const built = await assemblePublication()
    return {
      version,
      publishedAt: null,
      note: null,
      checksum: built.checksum,
      restoredFrom: null,
      scope: null,
      payload: built.payload,
    }
  }
  const row = await queryOne<{
    version: string
    publishedAt: string
    note: string | null
    checksum: string
    restoredFrom: string | null
    scope: StoredPublication['scope']
    payload: PublicationPayload
  }>(
    `select version::text, published_at as "publishedAt", note, checksum,
            restored_from::text as "restoredFrom", scope, payload
       from publications where version = $1`,
    [version],
  )
  if (!row) return null
  return {
    ...row,
    version: Number(row.version),
    restoredFrom: row.restoredFrom === null ? null : Number(row.restoredFrom),
  }
}
