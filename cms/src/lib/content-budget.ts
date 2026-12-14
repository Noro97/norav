import { gzipSync } from 'node:zlib'
import { CONTENT_BUDGET, CONTENT_BUDGET_WARNING, LOCALES, type Locale } from '@norav/content-schema'
import type { PublicationPayload, PublishProblem } from './publish'

/**
 * The content budget, checked before a publish rather than after a deploy.
 *
 * The site's CI fails when one language's baked snapshot grows past
 * `CONTENT_BUDGET` (scripts/check-bundle-size.mjs). That check runs on the
 * snapshot a later PR commits, long after the publish that grew it. Measuring
 * the next publication here lets the publish dialog warn as it nears the limit
 * and refuse to go past it.
 */

export interface LocaleSize {
  locale: Locale
  raw: number
  gzip: number
}

export interface ContentBudget {
  limit: { raw: number; gzip: number }
  /** The share of the limit past which the dialog warns. */
  warnAt: number
  locales: LocaleSize[]
}

const GZIP_LEVEL = 9

/**
 * How large each language's snapshot would be on the site, measured as the size
 * check measures the chunk it becomes: its bytes, and those gzipped at level 9.
 *
 * The chunk is this same JSON inside a `JSON.parse` call, split by top-level
 * key. On version 47 the two were within 0.1% raw, and the chunk gzipped about
 * 1.5% larger, which the warning at 90% leaves room for.
 */
export function measureContent(payload: PublicationPayload, version: number): ContentBudget {
  return {
    limit: CONTENT_BUDGET,
    warnAt: CONTENT_BUDGET_WARNING,
    locales: LOCALES.flatMap((locale) => {
      const snapshot = payload.locales[locale]
      if (!snapshot) return []
      const bytes = Buffer.from(JSON.stringify({ ...snapshot, version }))
      return [{ locale, raw: bytes.length, gzip: gzipSync(bytes, { level: GZIP_LEVEL }).length }]
    }),
  }
}

const kb = (bytes: number) => `${(bytes / 1000).toFixed(1)} KB`

/** A publish problem for each language and measure past the limit, worded like the size check's. */
export function budgetProblems(budget: ContentBudget): PublishProblem[] {
  return budget.locales.flatMap((size) =>
    (['raw', 'gzip'] as const)
      .filter((measure) => size[measure] > budget.limit[measure])
      .map((measure) => ({
        page: '(site)',
        block: 'content budget',
        locale: size.locale,
        path: measure,
        message:
          `The ${size.locale.toUpperCase()} snapshot would be ${kb(size[measure])}${measure === 'gzip' ? ' gzipped' : ''}, ` +
          `past the site's budget of ${kb(budget.limit[measure])}, and the site's size check would fail. ` +
          'Cut some copy, or raise CONTENT_BUDGET in packages/content-schema first.',
      })),
  )
}
