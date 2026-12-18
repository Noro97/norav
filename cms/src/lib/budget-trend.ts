import { CONTENT_BUDGET, CONTENT_BUDGET_WARNING, type Locale } from '@norav/content-schema'
import { measureContent, share, type ContentBudget } from './content-budget'
import { query } from './db'
import type { PublicationPayload } from './publish'

/** How many publications back the trend reads. */
export const TREND_LENGTH = 10

/** How full the fullest chunk of a kind is: 1 is the site's limit. */
export interface Fullest {
  share: number
  locale: Locale
  /** The page, for a page's chunk. */
  slug?: string
}

export interface BudgetPoint {
  version: number
  publishedAt: string
  shell: Fullest
  page: Fullest | null
}

export interface BudgetTrend {
  warnAt: number
  /** Oldest first. A version whose content can't be measured any more is left out. */
  points: BudgetPoint[]
}

const fullest = (candidates: readonly Fullest[]): Fullest | null =>
  candidates.reduce<Fullest | null>((most, next) => (!most || next.share > most.share ? next : most), null)

/** The two numbers the trend draws, out of a full measure. */
export function fullestOf(budget: ContentBudget): Pick<BudgetPoint, 'shell' | 'page'> | null {
  const shell = fullest(budget.locales.map(({ locale, shell }) => ({ locale, share: share(shell, CONTENT_BUDGET.shell) })))
  if (!shell) return null
  const page = fullest(
    budget.locales.flatMap(({ locale, pages }) =>
      pages.slice(0, 1).map((page) => ({ locale, slug: page.slug, share: share(page, CONTENT_BUDGET.page) })),
    ),
  )
  return { shell, page }
}

/**
 * A publication never changes, so each is measured once per server. Keyed with
 * its checksum: a local database that is reset gives its numbers out again.
 */
let measured: ReadonlyMap<string, ReturnType<typeof fullestOf>> = new Map()

function measure(version: number, payload: PublicationPayload): ReturnType<typeof fullestOf> {
  try {
    return fullestOf(measureContent(payload, version))
  } catch (error) {
    console.warn(`[budget] could not measure v${version}`, error)
    return null
  }
}

/** The content budget over the last publications, against today's limits. */
export async function budgetTrend(): Promise<BudgetTrend> {
  const recent = await query<{ version: string; checksum: string; published_at: string }>(
    `select version::text, checksum, published_at from publications order by publications.version desc limit $1`,
    [TREND_LENGTH],
  )
  const keyOf = (row: { version: string; checksum: string }) => `${row.version}:${row.checksum}`
  const unmeasured = recent.filter((row) => !measured.has(keyOf(row))).map((row) => row.version)
  const payloads =
    unmeasured.length === 0
      ? []
      : await query<{ version: string; payload: PublicationPayload }>(
          `select version::text, payload from publications where version = any($1::bigint[])`,
          [unmeasured],
        )
  const fresh = new Map(payloads.map((row) => [row.version, measure(Number(row.version), row.payload)]))
  measured = new Map(recent.map((row) => [keyOf(row), measured.get(keyOf(row)) ?? fresh.get(row.version) ?? null]))

  return {
    warnAt: CONTENT_BUDGET_WARNING,
    points: [...recent].reverse().flatMap((row) => {
      const sizes = measured.get(keyOf(row))
      return sizes ? [{ version: Number(row.version), publishedAt: new Date(row.published_at).toISOString(), ...sizes }] : []
    }),
  }
}
