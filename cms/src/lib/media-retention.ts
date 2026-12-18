import { errorMessage, recordQuietFailure } from './audit'
import { findUsage } from './content-references'
import { query, queryOne } from './db'
import { getStorage, mayRemoveFiles } from './storage'

/**
 * How many publications back a file must be unnamed before its bytes go.
 *
 * Not just the latest: the site paints first from the snapshot baked into its
 * bundle at build time, which can be several publishes behind until the next
 * deploy. Ten covers that gap with room to spare, and a portfolio's storage
 * does not notice a few superseded files.
 */
export const RETAINED_PUBLICATIONS = 10

/**
 * How long a file stays in the trash, restorable, before the sweep may take its
 * bytes. A deleted file and a replaced file's old bytes both wait here, so a
 * mistake has a month to be noticed.
 */
export const TRASH_DAYS = 30
const TRASH_WINDOW = `interval '${TRASH_DAYS} days'`

/** Whether any recent publication still names this URL. */
async function isPublished(url: string): Promise<boolean> {
  const row = await queryOne<{ published: boolean }>(
    `select exists (
       select 1 from (
         select payload from publications order by version desc limit $2
       ) recent
        where strpos(recent.payload::text, $1) > 0
     ) as published`,
    [url, RETAINED_PUBLICATIONS],
  )
  return row?.published ?? false
}

/**
 * Removes the bytes of a soft-deleted row now if nothing live names them, and
 * leaves them for `purgeRetired` otherwise. Returns whether they went.
 * `published` is the answer already known for many files at once (`publishedFiles`).
 */
export async function purgeIfUnpublished(
  row: { id: string; storage_key: string; url: string },
  published?: boolean,
): Promise<boolean> {
  if (published ?? (await isPublished(row.url))) return false
  if (!mayRemoveFiles()) {
    console.warn(`[media] kept ${row.storage_key}: the blob store is production's, the database is not`)
    return false
  }
  await getStorage().remove(row.storage_key)
  await query(`update media set purged_at = now() where id = $1`, [row.id])
  return true
}

/** What a purge was part of, for the record a failed one leaves. */
export type PurgeContext = 'delete' | 'replace' | 'sweep'

/**
 * `purgeIfUnpublished` for a caller whose own work is already done: the file is
 * retired either way. A failure is kept as a `media.purge.failed` audit row
 * rather than thrown, and the sweep after the next publish tries again.
 */
export async function purgeOrRecord(
  row: { id: string; storage_key: string; url: string },
  during: PurgeContext,
  published?: boolean,
): Promise<boolean> {
  try {
    return await purgeIfUnpublished(row, published)
  } catch (error) {
    console.warn('[media] could not purge a retired file', row.storage_key, error)
    await recordQuietFailure('media.purge.failed', {
      mediaId: row.id,
      storageKey: row.storage_key,
      during,
      error: errorMessage(error),
    })
    return false
  }
}

/**
 * The sweep, run after each publish: every file that has been out of the
 * library longer than the trash keeps it, and that the recent publications
 * have stopped naming, loses its bytes. Best-effort: a file that fails to
 * delete keeps its null `purged_at` and is tried again next time.
 */
export async function purgeRetired(): Promise<number> {
  const retired = await query<{ id: string; storage_key: string; url: string }>(
    `select id, storage_key, url from media
      where deleted_at is not null and purged_at is null and deleted_at <= now() - ${TRASH_WINDOW}`,
  )

  // The recent publications read once for all of them, not once per file.
  const published = await publishedFiles(retired)
  let purged = 0
  for (const row of retired) {
    if (await purgeOrRecord(row, 'sweep', published.has(row.id))) purged++
  }
  return purged
}

/** The rows the trash shows: out of the library, bytes kept, inside the window. */
export const IN_TRASH = `deleted_at is not null and purged_at is null and deleted_at > now() - ${TRASH_WINDOW}`

/** Takes live files out of the library. Returns the ids that moved. */
export async function moveToTrash(ids: readonly string[]): Promise<string[]> {
  const rows = await query<{ id: string }>(
    `update media set deleted_at = now() where id = any($1::uuid[]) and deleted_at is null returning id`,
    [ids],
  )
  return rows.map((row) => row.id)
}

/**
 * Puts files from the trash back in the library, where content that still
 * names them by id finds them again. A replaced file's old bytes come back as
 * an entry of their own. Returns the ids restored.
 */
export async function restoreFromTrash(ids: readonly string[]): Promise<string[]> {
  const rows = await query<{ id: string }>(
    `update media set deleted_at = null, replaced_by = null
      where id = any($1::uuid[]) and ${IN_TRASH}
      returning id`,
    [ids],
  )
  return rows.map((row) => row.id)
}

/**
 * Empties files out of the trash. Bytes no recent publication names go now;
 * the rest leave the trash and go with the sweep once the site stops showing
 * them, so deleting for good never breaks the live site.
 */
export async function deleteForever(ids: readonly string[]): Promise<{ purged: string[]; pending: string[] }> {
  const rows = await query<{ id: string; storage_key: string; url: string }>(
    `select id, storage_key, url from media where id = any($1::uuid[]) and ${IN_TRASH}`,
    [ids],
  )
  const published = await publishedFiles(rows)
  const purged: string[] = []
  const pending: string[] = []
  for (const row of rows) {
    if (await purgeOrRecord(row, 'delete', published.has(row.id))) {
      purged.push(row.id)
    } else {
      pending.push(row.id)
    }
  }
  if (pending.length > 0) {
    await query(`update media set deleted_at = least(deleted_at, now() - ${TRASH_WINDOW}) where id = any($1::uuid[])`, [
      pending,
    ])
  }
  return { purged, pending }
}

/** The ids of the files any of the recent publications names, out of `files`: `isPublished` for many at once. */
export async function publishedFiles(files: readonly { id: string; url: string }[]): Promise<Set<string>> {
  if (files.length === 0) return new Set()
  const recent = await query<{ text: string }>(
    `select payload::text as text from publications order by version desc limit $1`,
    [RETAINED_PUBLICATIONS],
  )
  return new Set(
    // The bare address, as `isPublished` matches it: inside a post's HTML it is escaped, not quoted.
    files.filter((file) => recent.some((row) => row.text.includes(file.url))).map((file) => file.id),
  )
}

/**
 * The live files nothing needs: no draft names them, and no publication the
 * site could be showing or restored to does. Each one can go to the trash
 * without anything on the site or in the admin noticing.
 */
export async function unusedFiles(): Promise<{ ids: string[]; usage: Map<string, string[]> }> {
  const live = await query<{ id: string; url: string }>(`select id, url from media where deleted_at is null`)
  const usage = await findUsage(live)
  const spare = live.filter((file) => !usage.has(file.id))
  const published = await publishedFiles(spare)
  return { ids: spare.filter((file) => !published.has(file.id)).map((file) => file.id), usage }
}
