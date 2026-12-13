import { queryOne } from './db'
import { buildPublication, type PublishProblem } from './publish'
import { summarizeChanges, type ChangeArea } from './publish-restore'

/**
 * What pressing Publish would do now, without doing it: the version it would
 * cut, what changes against the live one, and why it would be refused.
 *
 * Read-only. The publish itself still goes through `publishDrafts`, which
 * builds again, so a draft saved between this and the button press is
 * published, not lost; the dialog re-reads after any save.
 */
export interface PublishPlan {
  live: { version: number; publishedAt: string; restoredFrom: number | null } | null
  /** The version a publish would write. */
  next: number
  /** The drafts are exactly what the site shows. */
  unchanged: boolean
  problems: { path: string; message: string }[]
  areas: ChangeArea[]
}

/** The same address for a problem the publish route gives it. */
export function problemPath(problem: PublishProblem): string {
  return `${problem.page}/${problem.block}/${problem.locale}/${problem.path}`
}

export async function planPublish(): Promise<PublishPlan> {
  const built = await buildPublication()
  const row = await queryOne<{
    version: string
    checksum: string
    restored_from: string | null
    published_at: string
    payload: unknown
  }>(
    `select version::text, checksum, restored_from::text, published_at, payload
       from publications order by version desc limit 1`,
  )

  const live = row
    ? {
        version: Number(row.version),
        publishedAt: new Date(row.published_at).toISOString(),
        restoredFrom: row.restored_from === null ? null : Number(row.restored_from),
      }
    : null
  const next = (live?.version ?? 0) + 1

  if (!built.ok) {
    return {
      live,
      next,
      unchanged: false,
      problems: built.problems.map((problem) => ({ path: problemPath(problem), message: problem.message })),
      areas: [],
    }
  }

  const unchanged = row?.checksum === built.checksum
  return {
    live,
    next,
    unchanged,
    problems: [],
    areas: unchanged ? [] : summarizeChanges(row?.payload, built.payload),
  }
}
