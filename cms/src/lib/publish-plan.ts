import { budgetProblems, measureContent, type ContentBudget } from './content-budget'
import { queryOne } from './db'
import { altWarnings, type AltWarning } from './media-alt'
import { assemblePublication, type AssembledPublication, type PublishProblem } from './publish'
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
function problemPath(problem: PublishProblem): string {
  return `${problem.page}/${problem.block}/${problem.locale}/${problem.path}`
}

const addressed = (problems: PublishProblem[]) =>
  problems.map((problem) => ({ path: problemPath(problem), message: problem.message }))

/** The drafts against the newest publication: what both the dialog and the dashboard show of a publish. */
export type DraftsAgainstLive = Omit<PublishPlan, 'translations' | 'alt' | 'live'> & {
  live: (NonNullable<PublishPlan['live']> & { note: string | null }) | null
  /** The newest publication's content, for what else is compared with it. */
  livePayload: unknown
}

export async function compareWithLive(built: AssembledPublication): Promise<DraftsAgainstLive> {
  const row = await queryOne<{
    version: string
    checksum: string
    restored_from: string | null
    published_at: string
    note: string | null
    payload: unknown
  }>(
    `select version::text, checksum, restored_from::text, published_at, note, payload
       from publications order by publications.version desc limit 1`,
  )

  const live = row
    ? {
        version: Number(row.version),
        publishedAt: new Date(row.published_at).toISOString(),
        restoredFrom: row.restored_from === null ? null : Number(row.restored_from),
        note: row.note,
      }
    : null
  const next = (live?.version ?? 0) + 1
  const livePayload = row?.payload

  if (built.problems.length > 0) {
    return { live, next, unchanged: false, problems: addressed(built.problems), areas: [], budget: null, livePayload }
  }

  const unchanged = row?.checksum === built.checksum
  const budget = measureContent(built.payload, next)
  return {
    live,
    next,
    unchanged,
    // Unchanged content is already on the site, whatever it weighs.
    problems: unchanged ? [] : addressed(budgetProblems(budget)),
    areas: unchanged ? [] : summarizeChanges(livePayload, built.payload),
    budget,
    livePayload,
  }
}

export async function planPublish(): Promise<PublishPlan> {
  const built = await assemblePublication()
  const { livePayload, live, ...plan } = await compareWithLive(built)
  const shown = live && { version: live.version, publishedAt: live.publishedAt, restoredFrom: live.restoredFrom }
  if (!plan.budget) return { ...plan, live: shown, translations: [], alt: [] }

  // A warning must never stop the dialog from opening, so a fault here is no warnings.
  const translations = await translationWarnings(livePayload, built.payload).catch((error) => {
    console.error('[publish] could not work out the translation warnings', error)
    return []
  })
  const alt = await altWarnings(built.mediaUses).catch((error) => {
    console.error('[publish] could not check the alt text', error)
    return []
  })
  return { ...plan, live: shown, translations, alt }
}
