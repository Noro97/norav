import { gzipSync } from 'node:zlib'
import {
  CONTENT_BUDGET,
  CONTENT_BUDGET_WARNING,
  LOCALES,
  contentChunkName,
  splitSnapshot,
  type ContentLimit,
  type Locale,
} from '@norav/content-schema'
import type { PublicationPayload, PublishProblem } from './publish'

/**
 * The content budget, checked before a publish rather than after a deploy.
 *
 * The site bakes each language's snapshot as a shell every page loads and one chunk per
 * page (packages/content-schema/src/content-split.ts), and its CI fails when one grows past
 * `CONTENT_BUDGET` (scripts/check-bundle-size.mjs). That check runs on the snapshot a later
 * PR commits, long after the publish that grew it. Splitting and measuring the next
 * publication here lets the publish dialog warn as it nears a limit and refuse to go past it.
 */

export interface ChunkSize {
  raw: number
  gzip: number
}

export interface PageSize extends ChunkSize {
  slug: string
}

export interface LocaleSize {
  locale: Locale
  shell: ChunkSize
  /** Each page's own chunk, nearest its limit first. */
  pages: PageSize[]
}

export interface ContentBudget {
  limit: { shell: ContentLimit; page: ContentLimit }
  /** The share of a limit past which the dialog warns. */
  warnAt: number
  locales: LocaleSize[]
}

const GZIP_LEVEL = 9
const HASH = 'XXXXXXXX'

/**
 * The code around the JSON in each chunk, as Vite writes it once minified: the shell's map of
 * page loaders and its exports, and a page's export. On version 57 the JSON alone read 2.2 KB
 * short of English's shell, which loads 28 pages. With this the shell reads within 0.1% of the
 * build raw and about 2% short gzipped, since real hashes don't compress, and a page within a
 * few bytes; the warning at 90% leaves room for the difference.
 */
function shellCode(locale: Locale, slugs: string[]): string {
  const loaders = slugs.map(
    (slug) => `${JSON.stringify(slug)}:()=>e(()=>import("./${contentChunkName(locale, slug)}-${HASH}.js"),[])`,
  )
  return `import{_ as e}from"./index-${HASH}.js";const a=JSON.parse(\`\`);const o={${loaders.join(',')}};export{a as default,o as pages};`
}
const PAGE_CODE = "const e=JSON.parse('');export{e as default};"

function measureText(text: string): ChunkSize {
  const bytes = Buffer.from(text)
  return { raw: bytes.length, gzip: gzipSync(bytes, { level: GZIP_LEVEL }).length }
}

/** How much of its limit a chunk fills, by whichever measure is nearer. 1 is the limit. */
export const share = (size: ChunkSize, limit: ContentLimit) => Math.max(size.raw / limit.raw, size.gzip / limit.gzip)

/**
 * How large each language's shell and each of its pages would be on the site, measured as the
 * size check measures the chunks they become: their bytes, and those gzipped at level 9.
 */
export function measureContent(payload: PublicationPayload, version: number): ContentBudget {
  return {
    limit: CONTENT_BUDGET,
    warnAt: CONTENT_BUDGET_WARNING,
    locales: LOCALES.flatMap((locale) => {
      const snapshot = payload.locales[locale]
      if (!snapshot) return []
      const { shell, pages } = splitSnapshot({ ...snapshot, version })
      const slugs = pages.map((page) => page.slug)
      const sizes = pages
        .map((page) => ({ slug: page.slug, ...measureText(JSON.stringify(page) + PAGE_CODE) }))
        .sort((a, b) => share(b, CONTENT_BUDGET.page) - share(a, CONTENT_BUDGET.page))
      return [{ locale, shell: measureText(JSON.stringify(shell) + shellCode(locale, slugs)), pages: sizes }]
    }),
  }
}

const kb = (bytes: number) => `${(bytes / 1000).toFixed(1)} KB`

function overLimit(
  size: ChunkSize,
  limit: ContentLimit,
  locale: Locale,
  what: { page: string; name: string; budget: string },
): PublishProblem[] {
  return (['raw', 'gzip'] as const)
    .filter((measure) => size[measure] > limit[measure])
    .map((measure) => ({
      page: what.page,
      block: 'content budget',
      locale,
      path: measure,
      message:
        `${what.name} would be ${kb(size[measure])}${measure === 'gzip' ? ' gzipped' : ''}, ` +
        `past the site's budget of ${kb(limit[measure])} ${what.budget}, and the site's size check would fail. ` +
        'Cut some copy, or raise CONTENT_BUDGET in packages/content-schema first.',
    }))
}

/** A publish problem for each shell and page past its limit, worded like the size check's. */
export function budgetProblems(budget: ContentBudget): PublishProblem[] {
  return budget.locales.flatMap((size) => {
    const tag = size.locale.toUpperCase()
    return [
      ...overLimit(size.shell, budget.limit.shell, size.locale, {
        page: '(site)',
        name: `The ${tag} shell`,
        budget: 'for the copy every page loads',
      }),
      ...size.pages.flatMap((page) =>
        overLimit(page, budget.limit.page, size.locale, {
          page: page.slug,
          name: `The ${tag} page ${page.slug}`,
          budget: 'for one page',
        }),
      ),
    ]
  })
}
