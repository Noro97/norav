import { audit, errorMessage, recordQuietFailure } from '@/lib/audit'
import { budgetProblems, measureContent } from '@/lib/content-budget'
import { query, queryOne, withTransaction, type Queries } from '@/lib/db'
import { purgeRetired } from '@/lib/media-retention'
import {
  buildPublication,
  stampVersion,
  type PublicationPayload,
  type PublishProblem,
} from '@/lib/publish'
import { LOCALES } from '@norav/content-schema'

export type Rebuild = 'triggered' | 'not_configured' | 'failed'

export type PublishOutcome =
  | { ok: false; problems: PublishProblem[] }
  /** The site shows a restore, and publishing would replace it with the drafts. */
  | { ok: false; restoreLive: { version: number; restoredFrom: number } }
  /** The drafts aren't the ones the caller looked at (`expect`): this is what they give now. */
  | { ok: false; moved: { checksum: string } }
  | { ok: true; unchanged: true; version: number; checksum: string }
  | {
      ok: true
      unchanged: false
      version: number
      checksum: string
      publishedAt: string | undefined
      purged: number
      rebuild: Rebuild
    }

export interface LivePublication {
  version: number
  checksum: string
  /** The version a restore put back, for as long as the site shows it (`liveRestore`). */
  restoredFrom: number | null
}

/**
 * One key for every write to `publications`, publish and restore alike. Held
 * with `pg_advisory_xact_lock`, so it lets go when the transaction ends, commit
 * or rollback, and a crashed request can't leave it held.
 */
const PUBLICATIONS_LOCK = 7_314_001

/**
 * Takes the publications lock inside `tx`. A second publish waits here until
 * the first commits, then reads the version it wrote, so two at once give one
 * version and one "unchanged" rather than two versions of the same content.
 */
export async function lockPublications(tx: Queries): Promise<void> {
  await tx.query('select pg_advisory_xact_lock($1)', [PUBLICATIONS_LOCK])
}

/**
 * The version the restore on the site put back, or null. A publish of some
 * pages goes on top of what is live and leaves the rest as it was, so the
 * restore still stands under it: only a publish of the whole site ends it.
 */
export async function liveRestore(db: Pick<Queries, 'queryOne'> = { queryOne }): Promise<number | null> {
  const row = await db.queryOne<{ restored_from: string | null }>(
    `select restored_from::text from publications where scope is null order by publications.version desc limit 1`,
  )
  return row?.restored_from == null ? null : Number(row.restored_from)
}

/** What the site shows now: the newest publication. */
export async function livePublication(db: Queries = { query, queryOne }): Promise<LivePublication | null> {
  const row = await db.queryOne<{ version: string; checksum: string }>(
    `select version::text, checksum from publications order by publications.version desc limit 1`,
  )
  if (!row) return null
  return { version: Number(row.version), checksum: row.checksum, restoredFrom: await liveRestore(db) }
}

type Locked =
  | { kind: 'problems'; problems: PublishProblem[] }
  | { kind: 'unchanged'; version: number; checksum: string }
  | { kind: 'restore_live'; version: number; restoredFrom: number }
  | { kind: 'moved'; checksum: string }
  | { kind: 'recorded'; version: number; checksum: string; publishedAt: string | undefined }

/** The CMS's Publish button and `npm run release` both land here, so they can't drift apart. */
export async function publishDrafts(options: {
  note?: string
  actorId: string | null
  ip?: string | null
  /**
   * A restore leaves the drafts as they were, so publishing them puts back what
   * the restore took off the site. That has to be said once, so the caller
   * passes this after asking.
   */
  replaceRestore?: boolean
  /** The checksum of the drafts somebody read. Any other drafts are refused. */
  expect?: string
}): Promise<PublishOutcome> {
  // Built under the lock, from the drafts as they are once it's held: a save
  // that lands while another publish waits is in the version that publish cuts.
  const locked = await withTransaction(async (tx): Promise<Locked> => {
    await lockPublications(tx)
    const built = await buildPublication(tx)
    if (!built.ok) return { kind: 'problems', problems: built.problems }
    if (options.expect !== undefined && options.expect !== built.checksum) return { kind: 'moved', checksum: built.checksum }

    const live = await livePublication(tx)
    if (live?.checksum === built.checksum) {
      return { kind: 'unchanged', version: live.version, checksum: built.checksum }
    }
    if (live?.restoredFrom != null && !options.replaceRestore) {
      return { kind: 'restore_live', version: live.version, restoredFrom: live.restoredFrom }
    }

    const overBudget = budgetProblems(measureContent(built.payload, (live?.version ?? 0) + 1))
    if (overBudget.length > 0) return { kind: 'problems', problems: overBudget }

    const recorded = await recordPublication(
      { payload: built.payload, checksum: built.checksum, note: options.note, actorId: options.actorId },
      tx,
    )
    return { kind: 'recorded', ...recorded, checksum: built.checksum }
  })

  if (locked.kind === 'problems') return { ok: false, problems: locked.problems }
  if (locked.kind === 'moved') return { ok: false, moved: { checksum: locked.checksum } }
  if (locked.kind === 'unchanged') return { ok: true, unchanged: true, version: locked.version, checksum: locked.checksum }
  if (locked.kind === 'restore_live') {
    return { ok: false, restoreLive: { version: locked.version, restoredFrom: locked.restoredFrom } }
  }

  await audit({
    actorId: options.actorId,
    action: 'publish',
    entityType: 'page',
    ip: options.ip,
    diff: { version: locked.version, checksum: locked.checksum, note: options.note },
  })

  return {
    ok: true,
    unchanged: false,
    version: locked.version,
    checksum: locked.checksum,
    publishedAt: locked.publishedAt,
    ...(await afterPublication(locked.version)),
  }
}

/**
 * Writes one publication row, publish or restore. `db` is the caller's
 * transaction, which holds the publications lock.
 */
export async function recordPublication(
  options: {
    payload: PublicationPayload
    checksum: string
    note?: string
    actorId: string | null
    restoredFrom?: number
    /** What a publish of some pages took. Left out for the whole site. */
    scope?: { pages: string[]; posts: string[] }
  },
  db: Queries,
): Promise<{ version: number; publishedAt: string | undefined }> {
  const row = await db.queryOne<{ version: string; published_at: string }>(
    `insert into publications (payload, locales, checksum, note, author_id, restored_from, scope)
     values ($1, $2, $3, $4, $5, $6, $7)
     returning version::text, published_at`,
    [
      JSON.stringify(options.payload),
      LOCALES as unknown as string[],
      options.checksum,
      options.note ?? null,
      options.actorId,
      options.restoredFrom ?? null,
      options.scope ? JSON.stringify(options.scope) : null,
    ],
  )

  const version = Number(row?.version ?? 0)
  // The version is only known after the insert, so it is stamped into the
  // stored document in a second write, in the same transaction.
  await db.query(`update publications set payload = $2 where version = $1`, [
    version,
    JSON.stringify(stampVersion(options.payload, version)),
  ])
  return { version, publishedAt: row?.published_at }
}

/**
 * What follows any new publication: the file sweep, and the site's rebuild,
 * whose outcome is kept with the publication for History and the live status.
 */
export async function afterPublication(version: number): Promise<{ purged: number; rebuild: Rebuild }> {
  // Files retired since the last publish may have just stopped being shown.
  // A failed sweep costs storage, not the publish, and is retried next time.
  const purged = await purgeRetired().catch(async (error) => {
    console.warn('[media] purge after publish failed', error)
    await recordQuietFailure('media.purge.failed', { mediaId: null, during: 'sweep', error: errorMessage(error) })
    return 0
  })
  const rebuild = await triggerSiteRebuild()
  await query(`update publications set deploy_hook = $2 where version = $1`, [version, rebuild]).catch((error) =>
    console.error(`[publish] could not keep the deploy hook result for version ${version}`, error),
  )
  return { purged, rebuild }
}

/**
 * Asks the site to rebuild, so the snapshot baked into its bundle catches up
 * with what was just published.
 *
 * The site does not depend on this: it notices a new version on its own, at
 * runtime, from the manifest. What a rebuild buys is the *first* paint being
 * current too, rather than showing the previous copy for a moment. So a failure
 * here is reported, not raised — the publish itself already succeeded.
 */
async function triggerSiteRebuild(): Promise<Rebuild> {
  const hook = process.env.SITE_DEPLOY_HOOK_URL
  if (!hook) return 'not_configured'

  try {
    const response = await fetch(hook, { method: 'POST', signal: AbortSignal.timeout(5000) })
    if (!response.ok) {
      console.error(`[publish] deploy hook returned ${response.status}`)
      return 'failed'
    }
    return 'triggered'
  } catch (error) {
    console.error('[publish] deploy hook unreachable', error)
    return 'failed'
  }
}
