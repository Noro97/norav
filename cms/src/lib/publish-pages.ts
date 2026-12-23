import {
  inLocale,
  isResolvedReference,
  LOCALES,
  parseReference,
  SOURCE_LOCALE,
  type Locale,
  type Snapshot,
  type SnapshotEntry,
  type SnapshotPage,
} from '@norav/content-schema'
import { withMovedPages } from './address-moves'
import { audit } from './audit'
import { budgetProblems, measureContent, type ContentBudget } from './content-budget'
import { query, queryOne, withTransaction, type Queries } from './db'
import { altWarnings, type AltWarning } from './media-alt'
import { pagePath } from './pages'
import { answeredRedirects } from './redirects'
import {
  assemblePublication,
  checksumOf,
  type AssembledPublication,
  type PublicationPayload,
  type PublishProblem,
} from './publish'
import { checkRestorable, summarizeChanges, type ChangeArea } from './publish-restore'
import { afterPublication, liveRestore, lockPublications, recordPublication, type Rebuild } from './publish-run'
import { isServedIn } from './served-pages'
import { translationWarnings, type TranslationWarning } from './translation-warnings'

/**
 * Publishing some pages instead of the whole site.
 *
 * A publication is always the whole site, so this one is the live version with
 * the chosen pages' drafts in place of what it had: a page that is published in
 * the drafts goes in, replacing or joining, and one that isn't (a draft, or
 * gone) comes out. A page renamed since it went live comes out at its old
 * address too, and what linked to it there follows it. Everything else is the
 * live version's, byte for byte. Posts
 * whose date has come are taken the same way, by id, which is how the cron
 * publishes them without publishing anything else.
 *
 * It is checked as a full publish is: the chosen pages' sections against the
 * registry, the whole document as the site will read it, every card still
 * pointing at something the document has, and the size limit.
 */

export interface Selection {
  /** Pages by slug. */
  pages: readonly string[]
  /** Posts by id. */
  posts?: readonly string[]
}

/** What the publication took, as `publications.scope` keeps it. */
export interface PublicationScope {
  pages: string[]
  posts: string[]
}

export interface LiveDocument {
  version: number
  checksum: string
  publishedAt: string
  restoredFrom: number | null
  payload: PublicationPayload
}

export interface PageChange {
  slug: string
  /** In the drafts and live: replaced. Only in the drafts: added. Only live: taken off. */
  action: 'update' | 'add' | 'remove'
}

export interface PagesPlan {
  live: { version: number; publishedAt: string; restoredFrom: number | null }
  next: number
  pages: PageChange[]
  unchanged: boolean
  problems: { path: string; message: string }[]
  /** What this publish changes on the site. */
  areas: ChangeArea[]
  /** What stays unpublished: the drafts' other changes. */
  elsewhere: ChangeArea[]
  budget: ContentBudget | null
  translations: TranslationWarning[]
  alt: AltWarning[]
}

export type PagesOutcome =
  | { ok: false; reason: 'no_live' }
  | { ok: false; reason: 'moved'; live: number }
  | { ok: false; reason: 'problems'; problems: PublishProblem[] }
  | { ok: false; reason: 'restore_live'; restoreLive: { version: number; restoredFrom: number } }
  | { ok: true; unchanged: true; version: number; checksum: string }
  | {
      ok: true
      unchanged: false
      version: number
      checksum: string
      publishedAt: string | undefined
      scope: PublicationScope
      purged: number
      rebuild: Rebuild
    }

export async function liveDocument(db: Pick<Queries, 'queryOne'> = { queryOne }): Promise<LiveDocument | null> {
  const row = await db.queryOne<{
    version: string
    checksum: string
    published_at: string
    payload: PublicationPayload
  }>(
    `select version::text, checksum, published_at, payload
       from publications order by publications.version desc limit 1`,
  )
  if (!row) return null
  return {
    version: Number(row.version),
    checksum: row.checksum,
    publishedAt: new Date(row.published_at).toISOString(),
    restoredFrom: await liveRestore(db),
    payload: row.payload,
  }
}

/** A page's address, as the admin shows it. */
export const pageLabel = pagePath

/**
 * Puts the chosen items of `drafts` in place of the same items of `live`, in
 * the order a full publish would give them. `moved` are the live addresses of
 * chosen pages renamed since, each with its new one. Pure: no database, no
 * clock but `publishedAt`.
 */
export function swapIntoLive(
  live: PublicationPayload,
  drafts: PublicationPayload,
  selection: Selection,
  publishedAt: string,
  moved: ReadonlyMap<string, string> = new Map(),
): PublicationPayload {
  const pages = new Set(selection.pages)
  const posts = new Set(selection.posts ?? [])
  const published = new Set(drafts.locales[SOURCE_LOCALE]?.pages.map((page) => page.slug))
  const followed = [...moved].filter(([, to]) => published.has(to))
  const locales = {} as Record<Locale, Snapshot>

  for (const locale of LOCALES) {
    const next = drafts.locales[locale]
    if (!live.locales[locale] || !next) continue
    const was = followMoves(live.locales[locale], followed, locale)
    const pageList = merged<SnapshotPage>(was.pages, next.pages, (page) => page.slug, pages)
    const collections = { ...was.collections }
    if (posts.size > 0) {
      collections.posts = merged<SnapshotEntry>(was.collections.posts ?? [], next.collections.posts ?? [], (post) => post.id, posts)
    }
    // Redirects are the drafts', as a full publish would have them. One that
    // leads to a page or post this publish leaves off the site stays as it was live.
    const redirects = answeredRedirects(next, pageList, collections.posts ?? [], locale, was.redirects)
    locales[locale] = { ...was, publishedAt, pages: pageList, collections, redirects: redirects.length > 0 ? redirects : undefined }
  }

  const payload: PublicationPayload = { locales }
  const checksum = checksumOf(payload)
  for (const locale of LOCALES) {
    const snapshot = locales[locale]
    if (snapshot) snapshot.checksum = checksum
  }
  return payload
}

/**
 * The live content with its links to a renamed page led to where the page is
 * now: menu items, cards and canonicals, as the rename itself did in the
 * drafts. `followed` names pages the drafts publish, in the source language:
 * another one links to a page of the Lab without carrying it.
 */
function followMoves(was: Snapshot, followed: readonly (readonly [string, string])[], locale: Locale): Snapshot {
  if (followed.length === 0) return was
  const slugs = new Map(followed)
  const hrefs = new Map(followed.map(([from, to]) => [pagePath(from), pagePath(to)]))
  const canonicals = new Map(followed.map(([from, to]) => [inLocale(pagePath(from), locale), inLocale(pagePath(to), locale)]))

  const relink = (node: unknown): unknown => {
    if (isResolvedReference(node)) return { ...node, href: hrefs.get(node.href) ?? node.href }
    if (Array.isArray(node)) return node.map(relink)
    if (!node || typeof node !== 'object') return node
    return Object.fromEntries(Object.entries(node).map(([key, item]) => [key, relink(item)]))
  }
  return {
    ...was,
    pages: was.pages.map((page) => ({
      ...page,
      ...(page.canonical ? { canonical: canonicals.get(page.canonical) ?? page.canonical } : {}),
      blocks: page.blocks.map((block) => ({
        ...block,
        content: relink(withMovedPages(block.type, block.content, slugs)) as typeof block.content,
      })),
    })),
    collections: {
      ...was.collections,
      ...(was.collections.navigation && {
        navigation: was.collections.navigation.map((row) => {
          const to = slugs.get(String(row.data.page))
          return to ? { ...row, data: { ...row.data, page: to } } : row
        }),
      }),
    },
  }
}

/**
 * Live addresses the chosen pages had before they were renamed: old slug → new.
 * A snapshot doesn't name its pages' rows, but it does its sections', and a
 * live page is the one that holds most of its sections now. An address some
 * page has, in the Trash or out of it, is that page's to publish.
 */
async function movedPages(db: Queries, live: PublicationPayload, chosen: readonly string[]): Promise<Map<string, string>> {
  const pages = live.locales[SOURCE_LOCALE]?.pages ?? []
  const rows = await db.query<{ block: string; slug: string }>(
    `select b.id::text as block, p.slug from blocks b join pages p on p.id = b.page_id
      where b.id::text = any($1::text[])`,
    [pages.flatMap((page) => page.blocks.map((block) => block.id))],
  )
  const slugOf = new Map(rows.map((row) => [row.block, row.slug]))
  const taken = new Set((await db.query<{ slug: string }>(`select slug from pages`)).map((row) => row.slug))

  const moved = pages.flatMap((page): [string, string][] => {
    if (taken.has(page.slug)) return []
    const now = mostCommon(page.blocks.flatMap((block) => slugOf.get(block.id) ?? []))
    return now !== undefined && now !== page.slug && chosen.includes(now) ? [[page.slug, now]] : []
  })
  return new Map(moved)
}

function mostCommon(values: readonly string[]): string | undefined {
  const counts = new Map<string, number>()
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1)
  return [...counts].sort(([, a], [, b]) => b - a)[0]?.[0]
}

/**
 * The live list with the chosen keys taken from the drafts' list. The drafts'
 * order is the order a full publish writes, so it leads; a live item the drafts
 * no longer have keeps its place after the item it followed.
 */
function merged<T>(live: readonly T[], drafts: readonly T[], keyOf: (item: T) => string, chosen: ReadonlySet<string>): T[] {
  const fromDrafts = new Map(drafts.map((item) => [keyOf(item), item]))
  const kept = new Map(live.filter((item) => !chosen.has(keyOf(item))).map((item) => [keyOf(item), item]))
  const result: T[] = drafts.filter((item) => {
    const key = keyOf(item)
    return chosen.has(key) || kept.has(key)
  }).map((item) => (chosen.has(keyOf(item)) ? item : kept.get(keyOf(item))!))

  let after = -1
  for (const item of live) {
    const key = keyOf(item)
    const at = result.findIndex((placed) => keyOf(placed) === key)
    if (at >= 0) {
      after = at
      continue
    }
    if (!kept.has(key) || fromDrafts.has(key)) continue
    result.splice(after + 1, 0, item)
    after += 1
  }
  return result
}

/** Which pages a selection adds, replaces or takes off. */
export function pageChanges(live: PublicationPayload, drafts: PublicationPayload, slugs: readonly string[]): PageChange[] {
  const isLive = new Set((live.locales.en?.pages ?? []).map((page) => page.slug))
  const inDrafts = new Set((drafts.locales.en?.pages ?? []).map((page) => page.slug))
  return slugs.flatMap((slug): PageChange[] => {
    if (inDrafts.has(slug)) return [{ slug, action: isLive.has(slug) ? 'update' : 'add' }]
    return isLive.has(slug) ? [{ slug, action: 'remove' }] : []
  })
}

/**
 * Cards in the document that point at something it doesn't have: a page this
 * publish takes off, or a post or row the live version never had.
 */
export function danglingReferences(
  payload: PublicationPayload,
  pageSlugById: ReadonlyMap<string, string>,
): PublishProblem[] {
  const problems: PublishProblem[] = []
  for (const locale of LOCALES) {
    const doc = payload.locales[locale]
    if (!doc) continue
    const slugs = new Set(doc.pages.map((page) => page.slug))
    const rows = new Set(Object.values(doc.collections).flatMap((list) => list.map((row) => row.id)))
    // A page this language never carries (`isServedIn`) is not missing from it:
    // English's pass says whether the page is still on the site.
    const pagePresent = (slug: string) => slugs.has(slug) || !isServedIn(slug, locale)
    const present = (kind: string, id: string) =>
      kind === 'page' ? pagePresent(pageSlugById.get(id) ?? '') : rows.has(id)

    for (const page of doc.pages) {
      for (const block of page.blocks) {
        walk(block.content, '', (path, ref) => {
          const target = parseReference(ref)
          if (!target || present(target.kind, target.id)) return
          problems.push({
            page: page.slug,
            block: block.type,
            locale,
            path,
            message:
              target.kind === 'page'
                ? `Points at ${pageLabel(pageSlugById.get(target.id) ?? target.id)}, which this publish leaves off the site. Publish both together.`
                : `Points at a ${target.kind === 'post' ? 'post' : 'collection row'} the live site doesn't have. Publish the whole site instead.`,
          })
        })
      }
    }
  }
  return problems
}

function walk(node: unknown, path: string, onReference: (path: string, ref: string) => void): void {
  if (isResolvedReference(node)) return onReference(path, node.ref)
  if (Array.isArray(node)) return node.forEach((item, at) => walk(item, path ? `${path}.${at}` : `${at}`, onReference))
  if (node && typeof node === 'object') {
    for (const [key, item] of Object.entries(node)) walk(item, path ? `${path}.${key}` : key, onReference)
  }
}

interface Built {
  /** The selection's pages, and the old addresses of those renamed since they went live. */
  taken: string[]
  payload: PublicationPayload
  checksum: string
  /** Live already, with nothing in the way. A chosen page or post that can't go out changes nothing either, and isn't this. */
  unchanged: boolean
  problems: PublishProblem[]
  pages: PageChange[]
  drafts: AssembledPublication
}

/** The document a selection would publish on top of `live`, and what stops it. */
async function buildOnLive(db: Queries, live: LiveDocument, asked: Selection): Promise<Built> {
  const drafts = await assemblePublication(db)
  const moved = await movedPages(db, live.payload, asked.pages)
  const taken = [...new Set([...asked.pages, ...moved.keys()])]
  const selection: Selection = { ...asked, pages: taken }
  // From the table, not the drafts' document: a post with no text isn't in it, and that is its problem.
  const chosenPosts = await db.query<{ slug: string }>(`select slug from posts where id = any($1::uuid[]) and deleted_at is null`, [
    selection.posts ?? [],
  ])
  const postSlugs = new Set(chosenPosts.map((post) => post.slug))
  const chosenPages = new Set(selection.pages)
  const own = drafts.problems.filter((problem) =>
    problem.page === '(posts)' ? postSlugs.has(problem.block) : chosenPages.has(problem.page),
  )

  const payload = swapIntoLive(live.payload, drafts.payload, selection, new Date().toISOString(), moved)
  const ids = await db.query<{ id: string; slug: string }>(`select id, slug from pages where deleted_at is null`)
  const whole = await checkRestorable(payload, db)
  const problems = [
    ...own,
    ...whole.problems,
    ...danglingReferences(payload, new Map(ids.map((row) => [row.id, row.slug]))),
  ]
  const checksum = payload.locales.en?.checksum ?? ''
  const unchanged = checksum === live.checksum && own.length === 0
  if (problems.length === 0 && !unchanged) {
    problems.push(...budgetProblems(measureContent(payload, live.version + 1)))
  }
  return { taken, payload, checksum, unchanged, problems, pages: pageChanges(live.payload, drafts.payload, taken), drafts }
}

const addressed = (problems: PublishProblem[]) =>
  problems.map((problem) => ({
    path: `${problem.page}/${problem.block}/${problem.locale}/${problem.path}`,
    message: problem.message,
  }))

/** What publishing these pages would do now, without doing it. Null when nothing is live yet. */
export async function planPages(selection: Selection): Promise<PagesPlan | null> {
  const db = { query, queryOne }
  const live = await liveDocument(db)
  if (!live) return null
  const built = await buildOnLive(db, live, selection)
  const { unchanged } = built
  const chosen = new Set(built.pages.map((page) => pageLabel(page.slug)))

  const warn = <T,>(work: Promise<T[]>, what: string) =>
    work.catch((error) => {
      console.error(`[publish] could not work out the ${what}`, error)
      return [] as T[]
    })
  return {
    live: { version: live.version, publishedAt: live.publishedAt, restoredFrom: live.restoredFrom },
    next: live.version + 1,
    pages: built.pages,
    unchanged,
    problems: unchanged ? [] : addressed(built.problems),
    areas: unchanged ? [] : summarizeChanges(live.payload, built.payload),
    elsewhere: summarizeChanges(built.payload, built.drafts.payload).filter((area) => !chosen.has(area.label)),
    budget: measureContent(built.payload, live.version + 1),
    // Only the chosen pages': the others go out as they are live, behind or not.
    translations: unchanged
      ? []
      : (await warn(translationWarnings(live.payload, built.payload), 'translation warnings')).filter(
          (warning) => warning.area.kind === 'page' && built.taken.includes(warning.area.slug),
        ),
    alt: unchanged
      ? []
      : await warn(altWarnings(built.drafts.mediaUses.filter((use) => built.taken.includes(use.page))), 'alt text'),
  }
}

type Locked =
  | { kind: 'no_live' }
  | { kind: 'moved'; live: number }
  | { kind: 'problems'; problems: PublishProblem[] }
  | { kind: 'restore_live'; version: number; restoredFrom: number }
  | { kind: 'unchanged'; version: number; checksum: string }
  | { kind: 'recorded'; version: number; checksum: string; publishedAt: string | undefined; scope: PublicationScope }

/**
 * Publishes the selection on top of the live version. Built and written under
 * the publications lock, from the drafts as they are once it's held, as a full
 * publish is. `expectLive` is the version the person looked at: if another
 * publish landed since, nothing is written and they look again. `keepRestore`
 * is for a publish nobody is looking at: it stops at a restore, which took
 * drafts off the site on purpose.
 */
export async function publishPages(options: {
  selection: Selection
  note?: string
  actorId: string | null
  ip?: string | null
  expectLive?: number
  keepRestore?: boolean
}): Promise<PagesOutcome> {
  const locked = await withTransaction(async (tx): Promise<Locked> => {
    await lockPublications(tx)
    const live = await liveDocument(tx)
    if (!live) return { kind: 'no_live' }
    if (options.expectLive !== undefined && live.version !== options.expectLive) return { kind: 'moved', live: live.version }
    const built = await buildOnLive(tx, live, options.selection)
    if (built.unchanged) return { kind: 'unchanged', version: live.version, checksum: live.checksum }
    if (options.keepRestore && live.restoredFrom !== null) {
      return { kind: 'restore_live', version: live.version, restoredFrom: live.restoredFrom }
    }
    if (built.problems.length > 0) return { kind: 'problems', problems: built.problems }

    const posts = built.drafts.payload.locales.en?.collections.posts ?? []
    const scope: PublicationScope = {
      pages: built.pages.map((page) => page.slug),
      posts: posts.filter((post) => options.selection.posts?.includes(post.id)).map((post) => post.slug),
    }
    const recorded = await recordPublication(
      {
        payload: built.payload,
        checksum: built.checksum,
        note: options.note?.trim() || defaultNote(built.pages, scope.posts),
        actorId: options.actorId,
        scope,
      },
      tx,
    )
    return { kind: 'recorded', ...recorded, checksum: built.checksum, scope }
  })

  if (locked.kind === 'no_live') return { ok: false, reason: 'no_live' }
  if (locked.kind === 'moved') return { ok: false, reason: 'moved', live: locked.live }
  if (locked.kind === 'problems') return { ok: false, reason: 'problems', problems: locked.problems }
  if (locked.kind === 'restore_live') {
    return { ok: false, reason: 'restore_live', restoreLive: { version: locked.version, restoredFrom: locked.restoredFrom } }
  }
  if (locked.kind === 'unchanged') return { ok: true, unchanged: true, version: locked.version, checksum: locked.checksum }

  await audit({
    actorId: options.actorId,
    action: 'publish.pages',
    entityType: 'page',
    ip: options.ip,
    diff: { version: locked.version, checksum: locked.checksum, scope: locked.scope },
  })
  return {
    ok: true,
    unchanged: false,
    version: locked.version,
    checksum: locked.checksum,
    publishedAt: locked.publishedAt,
    scope: locked.scope,
    ...(await afterPublication(locked.version)),
  }
}

function defaultNote(pages: readonly PageChange[], posts: readonly string[]): string {
  const parts = [
    ...pages.map((page) => (page.action === 'remove' ? `took ${pageLabel(page.slug)} off` : `published ${pageLabel(page.slug)}`)),
    ...posts.map((slug) => `published the post ${slug}`),
  ]
  const line = parts.join(', ')
  return line ? `${line[0]!.toUpperCase()}${line.slice(1)}` : 'Published some pages'
}

/**
 * Posts whose date has come that the live site doesn't have yet: a later
 * date is how a post is scheduled, and the cron publishes these on their own.
 *
 * Only dates since the last publish of the whole site, or restore, count. That
 * publish took every post whose date had come, so an older one missing from
 * the site was left out on purpose: a restore put an earlier version back.
 */
export async function duePosts(
  db: Pick<Queries, 'query' | 'queryOne'> = { query, queryOne },
  now: Date = new Date(),
): Promise<string[]> {
  const live = await liveDocument(db)
  if (!live) return []
  const published = new Set((live.payload.locales.en?.collections.posts ?? []).map((post) => post.id))
  const due = await db.query<{ id: string }>(
    `select id from posts
      where deleted_at is null and status = 'published' and published_at <= $1
        and published_at > coalesce((select max(published_at) from publications where scope is null), '-infinity')
      order by published_at`,
    [now.toISOString()],
  )
  return due.map((row) => row.id).filter((id) => !published.has(id))
}
