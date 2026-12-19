import type { Snapshot, SnapshotBlock, SnapshotPage } from './snapshot'

/**
 * How the site bakes one locale's snapshot: a shell every page loads, and one chunk per page.
 *
 * A publication stays one document per locale (snapshot.ts), and the CMS serves it whole. The
 * site splits it at build time so a page downloads the shared copy and its own sections, not
 * every page's, and the CMS's publish dialog splits it the same way to measure the next
 * publication against `CONTENT_BUDGET`.
 *
 * The shell is the snapshot with each page but the chrome cut down to a summary: what one page
 * reads of another. That is its address and search title (the not-found page's map), its
 * sections' types and anchors (menus, links to a section, the sections fetched on hover), the
 * card a work list draws for it (its opening's title, description, format and stack, its case study's
 * diagram and first picture) and the pages its own work lists name (the map again). The head,
 * the share cards and the sitemap are drawn at build from the whole snapshot, so a summary
 * keeps only the title of its SEO.
 *
 * Plain enough for Node to load as it is: scripts/check-bundle-size.mjs and vite.config.ts
 * import it directly. Only types are imported here.
 */

/** The chrome every page ends with. The shell carries it whole. */
export const SHELL_PAGE = 'site'

/**
 * What a chunk of the copy is called in dist/assets, before its hash: `content.ru` for the
 * Russian shell, `content.ru.work.yerkir` for /ru/work/yerkir. The size check reads them back.
 */
export function contentChunkName(locale: string, slug?: string): string {
  return ['content', locale, ...(slug ? slug.split('/') : [])].join('.')
}

/**
 * A section as another page reads it. No id and no settings: only the page's own chunk renders
 * its sections, and the site finds a block by id or by type on loaded pages only.
 */
export type BlockSummary = Pick<SnapshotBlock, 'type' | 'anchorId' | 'content'>

/** A page whose own chunk hasn't loaded: only what other pages read of it. */
export interface PageSummary extends Omit<SnapshotPage, 'blocks'> {
  blocks: BlockSummary[]
  summary: true
}

export interface SplitSnapshot {
  /** Settings, collections, redirects, the chrome whole, and every other page as a summary. */
  shell: Snapshot
  /** Every page the shell summarises, whole, in the snapshot's order. */
  pages: SnapshotPage[]
}

/** Whether a page of a shell is a summary, whose own chunk holds its sections. */
export function isSummary(page: unknown): page is PageSummary {
  return (page as Partial<PageSummary> | undefined)?.summary === true
}

const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {}

/** The listed keys of an object that it has, in that order. */
function pick(source: Record<string, unknown>, keys: readonly string[]): Record<string, unknown> {
  return Object.fromEntries(keys.filter((key) => source[key] !== undefined).map((key) => [key, source[key]]))
}

const hasImage = (figure: unknown) => {
  const image = record(figure).image
  return typeof image === 'string' && image.trim() !== ''
}

/** What another page reads of a section: see src/content/work.ts and src/content/site-map.ts. */
function summarizeBlock(block: SnapshotBlock, index: number): BlockSummary {
  const source = record(block.content)
  const content: Record<string, unknown> = {}
  if (index === 0) {
    Object.assign(content, pick(source, ['title', 'description', 'format']))
    if (Array.isArray(source.techStack)) content.techStack = source.techStack.map((entry) => pick(record(entry), ['name']))
  }
  if (block.type === 'case_study') {
    Object.assign(content, pick(source, ['diagram']))
    const figure = Array.isArray(source.figures) ? source.figures.find(hasImage) : undefined
    if (figure) content.figures = [pick(record(figure), ['image', 'imageFocus', 'width', 'height'])]
  }
  if (block.type === 'work_index' && Array.isArray(source.items)) {
    content.items = source.items.map((item) => pick(record(item), ['page']))
  }
  return { type: block.type, anchorId: block.anchorId, content }
}

/** A page as other pages see it. Its search title in its language and in English, the fallback. */
export function summarizePage(page: SnapshotPage, locale: string): PageSummary {
  const seo = record(page.seo)
  const titles = Object.fromEntries(
    [...new Set([locale, 'en'])].filter((key) => seo[key] !== undefined).map((key) => [key, pick(record(seo[key]), ['title'])]),
  )
  return {
    ...(pick(page as unknown as Record<string, unknown>, ['slug', 'canonical', 'noindex', 'sitemap', 'preview']) as Pick<SnapshotPage, 'slug'>),
    seo: titles,
    blocks: page.blocks.map(summarizeBlock),
    summary: true,
  }
}

/**
 * The shell and the pages of one locale's snapshot. A page with no sections stays whole in the
 * shell: it draws as not found and has nothing to load.
 */
export function splitSnapshot(snapshot: Snapshot): SplitSnapshot {
  const split = (page: SnapshotPage) => page.slug !== SHELL_PAGE && page.blocks.length > 0
  return {
    // A summary sits where its page was, so a lookup in page order still meets the pages in that order.
    shell: {
      ...snapshot,
      pages: snapshot.pages.map((page) => (split(page) ? (summarizePage(page, snapshot.locale) as unknown as SnapshotPage) : page)),
    },
    pages: snapshot.pages.filter(split),
  }
}
