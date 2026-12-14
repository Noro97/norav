import { budgetProblems, measureContent, type ContentBudget } from './content-budget'
import { queryOne } from './db'
import { altWarnings, type AltWarning } from './media-alt'
import { buildPublication, type PublishProblem } from './publish'
import { summarizeChanges, type ChangeArea } from './publish-restore'
import { translationWarnings, type TranslationWarning } from './translation-warnings'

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
  /** Each language's next snapshot against the site's limit. Null when the drafts don't build. */
  budget: ContentBudget | null
  /** Where a translation is behind English. Warnings: they don't stop the publish. */
  translations: TranslationWarning[]
  /** Pictures shown with no alt text in a language. Warnings too. */
  alt: AltWarning[]
}

/** The same address for a problem the publish route gives it. */
export function problemPath(problem: PublishProblem): string {
  return `${problem.page}/${problem.block}/${problem.locale}/${problem.path}`
}

const addressed = (problems: PublishProblem[]) =>
  problems.map((problem) => ({ path: problemPath(problem), message: problem.message }))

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
      problems: addressed(built.problems),
      areas: [],
      budget: null,
      translations: [],
      alt: [],
    }
  }

  const unchanged = row?.checksum === built.checksum
  const budget = measureContent(built.payload, next)
  // A warning must never stop the dialog from opening, so a fault here is no warnings.
  const translations = await translationWarnings(row?.payload, built.payload).catch((error) => {
    console.error('[publish] could not work out the translation warnings', error)
    return []
  })
  const alt = await altWarnings(built.mediaUses).catch((error) => {
    console.error('[publish] could not check the alt text', error)
    return []
  })
  return {
    live,
    next,
    unchanged,
    // Unchanged content is already on the site, whatever it weighs.
    problems: unchanged ? [] : addressed(budgetProblems(budget)),
    areas: unchanged ? [] : summarizeChanges(row?.payload, built.payload),
    budget,
    translations,
    alt,
  }
}
