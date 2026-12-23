import {
  getBlockDefinition,
  getCollectionDefinition,
  LOCALES,
  pickLocalized,
  SOURCE_LOCALE,
  type Locale,
  type Snapshot,
  type SnapshotBlock,
  type SnapshotPage,
} from '@norav/content-schema'
import { lockRedirects } from './address-moves'
import { audit } from './audit'
import { queryOne, withTransaction, type Queries } from './db'
import { assemblePublication, type PublicationPayload } from './publish'
import { isServedIn } from './served-pages'
import {
  draftBlockContent,
  draftBlockSettings,
  draftEntry,
  draftPost,
  draftSeo,
  draftSetting,
  libraryIndex,
  translationOverlay,
  type LibraryIndex,
} from './publication-drafts'
import { isFixedPage } from './pages'
import { pageLabel } from './publish-pages'
import { lockPublications } from './publish-run'
import { summarizeChanges, type ChangeArea } from './publish-restore'
import { listRedirects, readAddressBook, redirectProblem, type Redirect } from './redirects'
import { keepRevision } from './revisions'
import { restoredStatus } from './translation-review'
import { TRANSLATED_SETTINGS, type StoredStatus } from './translation-state'

/**
 * Copies an old version's content back into the drafts: the whole site, one
 * page or one section. Discarding drafts is the same copy, from the version
 * that is live.
 *
 * It writes by block and entry id, so a section comes back to the row it was,
 * and a deleted one comes back from the trash. Anything it replaces is kept as
 * a revision first, so a copy can itself be undone from a history drawer. A
 * section whose kind no longer exists is skipped, and said so. Nothing is
 * published: the live site changes at the next publish.
 *
 * Copying a page makes it the version's page: its sections in that order,
 * shown, and any section the version didn't have hidden, not deleted. Copying
 * the whole site does the same for every page, setting, collection and post,
 * makes a draft of each page the version didn't publish, and puts back the
 * version's redirects. A post the version didn't have is left alone: its date
 * may be how it's scheduled.
 */

export type CopyScope = { kind: 'site' } | { kind: 'page'; slug: string } | { kind: 'section'; blockId: string }

export interface CopyReport {
  version: number
  sections: number
  pages: number
  rows: number
  posts: number
  settings: number
  /** Redirects added, changed or removed. */
  redirects: number
  /** Sections and rows hidden, and pages made drafts, because the version didn't have them. */
  hidden: number
  /** What couldn't come back, and why. */
  skipped: string[]
  /** What came back differently, and why. */
  notes: string[]
}

export type CopyOutcome =
  | { ok: false; reason: 'not_found' }
  | { ok: false; reason: 'not_in_version'; message: string }
  | { ok: true; report: CopyReport }

export interface CopyPlan {
  version: number
  live: boolean
  /** What the copy would change in the drafts, as the publish dialog shows changes. */
  areas: ChangeArea[]
}

interface Target {
  version: number
  live: boolean
  docs: Record<Locale, Snapshot>
}

/** A version by number, or the one that's live. */
async function readTarget(version: number | 'live', db: Pick<Queries, 'queryOne'> = { queryOne }): Promise<Target | null> {
  const row = await db.queryOne<{ version: string; payload: PublicationPayload; live: boolean }>(
    `select version::text, payload,
            version = (select max(version) from publications) as live
       from publications
      where version = coalesce($1::bigint, (select max(version) from publications))`,
    [version === 'live' ? null : version],
  )
  if (!row?.payload?.locales?.en) return null
  return { version: Number(row.version), live: row.live, docs: row.payload.locales }
}

function locate(doc: Snapshot, blockId: string): { page: SnapshotPage; block: SnapshotBlock } | null {
  for (const page of doc.pages) {
    const block = page.blocks.find((candidate) => candidate.id === blockId)
    if (block) return { page, block }
  }
  return null
}

/** Why a scope isn't in a version, or null when it is. */
function missingFrom(target: Target, scope: CopyScope): string | null {
  const v = `Version ${target.version}`
  if (scope.kind === 'page' && !target.docs.en.pages.some((page) => page.slug === scope.slug)) {
    return target.live
      ? `${pageLabel(scope.slug)} isn't on the live site, so it has no published state to go back to.`
      : `${v} doesn't have ${pageLabel(scope.slug)}.`
  }
  if (scope.kind === 'section' && !locate(target.docs.en, scope.blockId)) {
    return target.live
      ? "This section isn't on the live site, so it has no published state to go back to."
      : `${v} doesn't have this section.`
  }
  return null
}

/** What copying would change in the drafts, for the confirmation. */
export async function planCopy(version: number | 'live', scope: CopyScope): Promise<CopyPlan | { missing: string } | null> {
  const target = await readTarget(version)
  if (!target) return null
  const missing = missingFrom(target, scope)
  if (missing) return { missing }

  const drafts = await assemblePublication()
  const areas = summarizeChanges(drafts.payload, { locales: target.docs })
  const label =
    scope.kind === 'page'
      ? pageLabel(scope.slug)
      : scope.kind === 'section'
        ? pageLabel(locate(target.docs.en, scope.blockId)!.page.slug)
        : null
  return { version: target.version, live: target.live, areas: label ? areas.filter((area) => area.label === label) : areas }
}

const TRANSLATIONS = LOCALES.filter((locale) => locale !== SOURCE_LOCALE)

interface Context {
  tx: Queries
  docs: Record<Locale, Snapshot>
  index: LibraryIndex
  report: CopyReport
  authorId: string | null
}

/** Whatever a copy replaces is kept, never merged into an edit's revision: it is the only copy left. */
const keep = (ctx: Context, target: Parameters<typeof keepRevision>[1], before: unknown, after: unknown) =>
  keepRevision(ctx.tx, target, { before, after, authorId: ctx.authorId, merge: false })

/**
 * Writes the scope's content from a version back into the drafts. Under the
 * publications lock, so no publish cuts a version from half-copied drafts, and
 * "live" means the version that is live once the lock is held.
 */
export async function copyIntoDrafts(options: {
  version: number | 'live'
  scope: CopyScope
  actorId: string | null
  ip?: string | null
}): Promise<CopyOutcome> {
  type Copied = Exclude<CopyOutcome, { ok: true }> | { ok: true; report: CopyReport; live: boolean }
  const outcome = await withTransaction(async (tx): Promise<Copied> => {
    await lockPublications(tx)
    const target = await readTarget(options.version, tx)
    if (!target) return { ok: false, reason: 'not_found' }
    const missing = missingFrom(target, options.scope)
    if (missing) return { ok: false, reason: 'not_in_version', message: missing }

    const media = await tx.query<{
      id: string
      url: string
      mime: string
      alt: Record<string, string> | null
      poster_id: string | null
      replaced_by: string | null
    }>(`select id, url, mime, alt, poster_id, replaced_by from media`)
    const report: CopyReport = {
      version: target.version,
      sections: 0,
      pages: 0,
      rows: 0,
      posts: 0,
      settings: 0,
      redirects: 0,
      hidden: 0,
      skipped: [],
      notes: [],
    }
    const ctx: Context = { tx, docs: target.docs, index: libraryIndex(media), report, authorId: options.actorId }
    if (options.scope.kind === 'section') await copySection(ctx, options.scope.blockId)
    else if (options.scope.kind === 'page') await copyPage(ctx, options.scope.slug)
    else {
      const working = await workingRedirects(tx)
      for (const page of target.docs.en.pages) await copyPage(ctx, page.slug)
      await draftPagesNotIn(ctx)
      await copySettings(ctx)
      await copyCollections(ctx)
      await copyPosts(ctx)
      await copyRedirects(ctx, working)
    }
    return { ok: true, report, live: target.live }
  })
  if (!outcome.ok) return outcome

  await audit({
    actorId: options.actorId,
    action: outcome.live ? 'drafts.discard' : 'publication.copy',
    entityType: options.scope.kind === 'section' ? 'block' : 'page',
    entityId: options.scope.kind === 'section' ? options.scope.blockId : null,
    ip: options.ip,
    diff: { version: outcome.report.version, scope: options.scope, report: outcome.report },
  })
  return { ok: true, report: outcome.report }
}

interface BlockRow {
  id: string
  type: string
  page_id: string
  position: string
  anchor_id: string | null
  is_visible: boolean
  settings: Record<string, unknown>
  deleted_at: string | null
}

const sectionState = (row: BlockRow) => ({
  settings: row.settings,
  isVisible: row.is_visible && row.deleted_at === null,
  anchorId: row.anchor_id,
})

async function blockRows(tx: Queries, ids: readonly string[]): Promise<Map<string, BlockRow>> {
  const rows = await tx.query<BlockRow>(
    `select id, type, page_id, position::text, anchor_id, is_visible, settings, deleted_at
       from blocks where id = any($1::uuid[])`,
    [ids],
  )
  return new Map(rows.map((row) => [row.id, row]))
}

/** The block's kind still exists and matches the row it would write. */
function writable(ctx: Context, block: SnapshotBlock, existing: BlockRow | undefined, where: string): boolean {
  if (!getBlockDefinition(block.type)) {
    ctx.report.skipped.push(`A ${block.type} section on ${where}: that kind of section no longer exists.`)
    return false
  }
  if (existing && existing.type !== block.type) {
    ctx.report.skipped.push(`A ${block.type} section on ${where}: its row now holds a ${existing.type} section.`)
    return false
  }
  return true
}

async function copyPage(ctx: Context, slug: string): Promise<void> {
  const page = ctx.docs.en.pages.find((candidate) => candidate.slug === slug)
  if (!page) return
  const where = pageLabel(slug)
  const seo = draftSeo(page.seo, ctx.index)
  // The English copy names a page's canonical as the CMS stores it: unprefixed.
  const search = { canonical: page.canonical ?? '', noindex: page.noindex === true, inSitemap: page.sitemap !== false }
  const row = await ctx.tx.queryOne<{
    id: string
    status: string
    seo: Record<string, unknown>
    canonical: string
    noindex: boolean
    inSitemap: boolean
  }>(`select id, status, seo, canonical, noindex, in_sitemap as "inSitemap" from pages where slug = $1`, [slug])
  let pageId: string
  if (row) {
    pageId = row.id
    const before = { status: row.status, seo: row.seo, canonical: row.canonical, noindex: row.noindex, inSitemap: row.inSitemap }
    await keep(ctx, { type: 'page', id: row.id }, { slug, ...before }, { slug, status: 'published', seo, ...search })
    // A page in the trash comes out of it: the copy says it is on the site.
    await ctx.tx.query(
      `update pages set status = 'published', seo = $2, canonical = $3, noindex = $4, in_sitemap = $5, deleted_at = null
        where id = $1`,
      [row.id, JSON.stringify(seo), search.canonical, search.noindex, search.inSitemap],
    )
  } else {
    const created = await ctx.tx.queryOne<{ id: string }>(
      `insert into pages (slug, status, seo, canonical, noindex, in_sitemap) values ($1, 'published', $2, $3, $4, $5) returning id`,
      [slug, JSON.stringify(seo), search.canonical, search.noindex, search.inSitemap],
    )
    pageId = created!.id
  }
  ctx.report.pages += 1
  for (const locale of TRANSLATIONS) await restoredStatus(ctx.tx, { type: 'seo', id: pageId }, 'seo', locale, seo[SOURCE_LOCALE] ?? {})

  const existing = await blockRows(ctx.tx, page.blocks.map((block) => block.id))
  const blocks = page.blocks.filter((block) => writable(ctx, block, existing.get(block.id), where))
  const ids = blocks.map((block) => block.id)
  // Anchors are unique on a page: the sections coming back let theirs go first,
  // so two of them can trade.
  await ctx.tx.query(`update blocks set anchor_id = null where id = any($1::uuid[]) and anchor_id is not null`, [ids])
  for (const [at, block] of blocks.entries()) {
    await writeBlock(ctx, block, { pageId, position: (at + 1) * 1000, existing: existing.get(block.id), where })
  }

  const others = await ctx.tx.query<BlockRow>(
    `select id, type, page_id, position::text, anchor_id, is_visible, settings, deleted_at
       from blocks
      where page_id = $1 and deleted_at is null and is_visible and not (id = any($2::uuid[]))`,
    [pageId, page.blocks.map((block) => block.id)],
  )
  for (const other of others) {
    await keep(ctx, { type: 'block', id: other.id, key: 'settings' }, sectionState(other), { ...sectionState(other), isVisible: false })
    await ctx.tx.query(`update blocks set is_visible = false, version = version + 1 where id = $1`, [other.id])
    ctx.report.hidden += 1
  }
}

async function copySection(ctx: Context, blockId: string): Promise<void> {
  const found = locate(ctx.docs.en, blockId)
  if (!found) return
  const where = pageLabel(found.page.slug)
  const existing = (await blockRows(ctx.tx, [blockId])).get(blockId)
  if (!writable(ctx, found.block, existing, where)) return

  // A section stays where it is now; one in the trash goes back where it was.
  let pageId = existing?.page_id
  if (!pageId) {
    const page = await ctx.tx.queryOne<{ id: string }>(`select id from pages where slug = $1 and deleted_at is null`, [found.page.slug])
    if (!page) {
      ctx.report.skipped.push(`The ${found.block.type} section: the page it was on, ${where}, no longer exists.`)
      return
    }
    pageId = page.id
  }
  if (!existing || existing.deleted_at) {
    const twin = await twinOf(ctx.tx, found.block, pageId)
    if (twin) {
      ctx.report.skipped.push(`The ${twin} section: its page already has one, and it can only appear once. Remove that one first.`)
      return
    }
  }
  const position = existing
    ? Number(existing.position)
    : Number(
        (
          await ctx.tx.queryOne<{ next: string }>(
            `select (coalesce(max(position), 0) + 1000)::text as next from blocks where page_id = $1 and deleted_at is null`,
            [pageId],
          )
        )?.next ?? 1000,
      )
  await writeBlock(ctx, found.block, { pageId, position, existing, where })
}

/** The name of a section's kind when it can appear once and the page has another one, or null. */
async function twinOf(tx: Queries, block: SnapshotBlock, pageId: string): Promise<string | null> {
  const definition = getBlockDefinition(block.type)
  if (!definition?.singleton) return null
  const other = await tx.queryOne(
    `select 1 from blocks where page_id = $1 and type = $2 and deleted_at is null and id <> $3`,
    [pageId, block.type, block.id],
  )
  return other ? definition.label : null
}

/** A row deleted for good since the version comes back under its old id: the confirmation listed it. */
function comeBack(ctx: Context, what: string): void {
  ctx.report.notes.push(`${what} had been deleted for good. It's back as version ${ctx.report.version} had it.`)
}

/** The anchor, unless another section on the page holds it. */
async function freeAnchor(ctx: Context, pageId: string, anchor: string | null, blockId: string, where: string) {
  if (!anchor) return null
  const holder = await ctx.tx.queryOne<{ id: string }>(
    `select id from blocks where page_id = $1 and anchor_id = $2 and deleted_at is null and id <> $3`,
    [pageId, anchor, blockId],
  )
  if (!holder) return anchor
  ctx.report.notes.push(`Another section on ${where} uses #${anchor}, so the copied one was left without an anchor.`)
  return null
}

async function writeBlock(
  ctx: Context,
  block: SnapshotBlock,
  at: { pageId: string; position: number; existing: BlockRow | undefined; where: string },
): Promise<void> {
  const translated = locate(ctx.docs.ru ?? ctx.docs.en, block.id)?.block
  const content = draftBlockContent(block.type, { en: block.content, ru: translated?.content }, ctx.index)
  const settings = draftBlockSettings(block.settings, ctx.index)
  const anchorId = await freeAnchor(ctx, at.pageId, block.anchorId, block.id, at.where)

  if (at.existing) {
    await keep(ctx, { type: 'block', id: block.id, key: 'settings' }, sectionState(at.existing), {
      settings,
      isVisible: true,
      anchorId,
    })
    await ctx.tx.query(
      `update blocks
          set page_id = $2, position = $3, anchor_id = $4, is_visible = true, settings = $5,
              deleted_at = null, version = version + 1
        where id = $1`,
      [block.id, at.pageId, at.position, anchorId, JSON.stringify(settings)],
    )
  } else {
    comeBack(ctx, `A ${block.type} section on ${at.where}`)
    await ctx.tx.query(
      `insert into blocks (id, page_id, type, position, anchor_id, is_visible, settings)
       values ($1, $2, $3, $4, $5, true, $6)`,
      [block.id, at.pageId, block.type, at.position, anchorId, JSON.stringify(settings)],
    )
  }

  // A language whose snapshot doesn't carry the page (the Lab's, in Russian) says nothing of
  // the section, so its translation stays as the drafts have it.
  const page = locate(ctx.docs.en, block.id)?.page
  for (const locale of LOCALES.filter((candidate) => !page || isServedIn(page.slug, candidate))) {
    const previous = await ctx.tx.queryOne<{ content: unknown; status: StoredStatus | null }>(
      `select content, status from block_translations where block_id = $1 and locale = $2`,
      [block.id, locale],
    )
    await keep(ctx, { type: 'block', id: block.id, locale }, previous?.content, content[locale])
    const status =
      locale === SOURCE_LOCALE
        ? 'ready'
        : await restoredStatus(ctx.tx, { type: 'block', id: block.id }, block.type, locale, content[SOURCE_LOCALE], previous?.status)
    await ctx.tx.query(
      `insert into block_translations (block_id, locale, content, status)
       values ($1, $2, $3, $4)
       on conflict (block_id, locale) do update set content = excluded.content, status = excluded.status`,
      [block.id, locale, JSON.stringify(content[locale]), status],
    )
  }
  ctx.report.sections += 1
}

async function draftPagesNotIn(ctx: Context): Promise<void> {
  const rows = await ctx.tx.query<{ id: string; slug: string; status: string; seo: unknown }>(
    `select id, slug, status, seo from pages where status = 'published' and deleted_at is null and not (slug = any($1::text[]))`,
    [ctx.docs.en.pages.map((page) => page.slug)],
  )
  for (const row of rows.filter(({ slug }) => !isFixedPage(slug))) {
    await keep(ctx, { type: 'page', id: row.id }, { slug: row.slug, status: row.status, seo: row.seo }, {
      slug: row.slug,
      status: 'draft',
      seo: row.seo,
    })
    await ctx.tx.query(`update pages set status = 'draft' where id = $1`, [row.id])
    ctx.report.hidden += 1
  }
}

async function copySettings(ctx: Context): Promise<void> {
  for (const [key, published] of Object.entries(ctx.docs.en.settings)) {
    const value = draftSetting(key, published, ctx.index)
    const previous = await ctx.tx.queryOne<{ value: unknown }>(`select value from settings where key = $1`, [key])
    await keep(ctx, { type: 'settings', key }, previous?.value, value)
    await ctx.tx.query(
      `insert into settings (key, value) values ($1, $2) on conflict (key) do update set value = excluded.value`,
      [key, JSON.stringify(value)],
    )
    if (Object.hasOwn(TRANSLATED_SETTINGS, key)) {
      for (const locale of TRANSLATIONS) await restoredStatus(ctx.tx, { type: 'setting', id: key }, key, locale, value)
    }
    ctx.report.settings += 1
  }
  await copySettingTranslations(ctx)
}

/**
 * A translated setting's words in each language, where they differ from the
 * source's: a version from before setting translations has none, and copying
 * it clears them, so the copy publishes as that version did.
 */
async function copySettingTranslations(ctx: Context): Promise<void> {
  for (const key of Object.keys(TRANSLATED_SETTINGS)) {
    const source = ctx.docs.en.settings[key]
    if (source === undefined) continue
    for (const locale of LOCALES) {
      if (locale === SOURCE_LOCALE) continue
      const published = ctx.docs[locale]?.settings[key]
      const words = translationOverlay(pickLocalized(TRANSLATED_SETTINGS[key] ?? [], published), source)
      const previous = await ctx.tx.queryOne<{ value: unknown }>(
        `select value from setting_translations where key = $1 and locale = $2`,
        [key, locale],
      )
      await keep(ctx, { type: 'settings', key, locale }, previous?.value, words)
      if (previous || Object.keys(words as Record<string, unknown>).length > 0) {
        await ctx.tx.query(
          `insert into setting_translations (key, locale, value) values ($1, $2, $3)
           on conflict (key, locale) do update set value = excluded.value`,
          [key, locale, JSON.stringify(words)],
        )
      }
    }
  }
}

/**
 * Gives each copied row its version's slug. Slugs are unique among live rows,
 * so the copied rows let theirs go first, and two of them can trade; one whose
 * slug another row holds now keeps the one it had, and is named in a note.
 */
async function placeSlugs(
  ctx: Context,
  table: 'entries' | 'posts',
  rows: readonly { id: string; slug: string; previous: string | null }[],
  scopeSql: string,
  scopeParams: unknown[],
): Promise<Map<string, string>> {
  const ids = rows.map((row) => row.id)
  await ctx.tx.query(`update ${table} set slug = id::text where id = any($1::uuid[])`, [ids])
  const placed = new Map<string, string>()
  for (const row of rows) {
    const taken = async (slug: string) =>
      Boolean(
        await ctx.tx.queryOne(
          `select 1 from ${table}
            where slug = $1 and deleted_at is null and not (id = any($2::uuid[])) ${scopeSql}`,
          [slug, ids, ...scopeParams],
        ),
      )
    if (!(await taken(row.slug))) {
      placed.set(row.id, row.slug)
      continue
    }
    const fallback = row.previous && !(await taken(row.previous)) ? row.previous : `${row.slug}-${row.id.slice(0, 8)}`
    ctx.report.notes.push(`"${row.slug}" belongs to another row now, so the copied one is at "${fallback}".`)
    placed.set(row.id, fallback)
  }
  return placed
}

async function copyCollections(ctx: Context): Promise<void> {
  for (const [collection, rows] of Object.entries(ctx.docs.en.collections)) {
    if (collection === 'posts') continue
    if (!getCollectionDefinition(collection)) {
      ctx.report.skipped.push(`The ${collection} collection: it no longer exists.`)
      continue
    }
    const existing = new Map(
      (
        await ctx.tx.query<{ id: string; slug: string; data: unknown; is_visible: boolean; deleted_at: string | null }>(
          `select id, slug, data, is_visible, deleted_at from entries where id = any($1::uuid[])`,
          [rows.map((row) => row.id)],
        )
      ).map((row) => [row.id, row]),
    )
    const slugs = await placeSlugs(
      ctx,
      'entries',
      rows.map((row) => ({ id: row.id, slug: row.slug, previous: existing.get(row.id)?.slug ?? null })),
      'and collection = $3',
      [collection],
    )

    for (const [at, row] of rows.entries()) {
      const translated = ctx.docs.ru?.collections[collection]?.find((candidate) => candidate.id === row.id)
      const draft = draftEntry(collection, { en: row.data, ru: translated?.data }, ctx.index)
      if (!draft) continue
      const slug = slugs.get(row.id) ?? row.slug
      const before = existing.get(row.id)
      if (!before) comeBack(ctx, `The ${collection} row "${slug}"`)
      if (before) {
        await keep(
          ctx,
          { type: 'entry', id: row.id, key: 'data' },
          { data: before.data, isVisible: before.is_visible && before.deleted_at === null, slug: before.slug },
          { data: draft.data, isVisible: true, slug },
        )
      }
      await ctx.tx.query(
        `insert into entries (id, collection, slug, position, is_visible, data)
         values ($1, $2, $3, $4, true, $5)
         on conflict (id) do update
            set slug = excluded.slug, position = excluded.position, is_visible = true,
                data = excluded.data, deleted_at = null, version = entries.version + 1`,
        [row.id, collection, slug, (at + 1) * 1000, JSON.stringify(draft.data)],
      )
      for (const locale of LOCALES) {
        const previous = await ctx.tx.queryOne<{ data: unknown; status: StoredStatus | null }>(
          `select data, status from entry_translations where entry_id = $1 and locale = $2`,
          [row.id, locale],
        )
        await keep(ctx, { type: 'entry', id: row.id, locale }, previous?.data, draft.translations[locale])
        const status =
          locale === SOURCE_LOCALE
            ? 'ready'
            : await restoredStatus(ctx.tx, { type: 'entry', id: row.id }, collection, locale, draft.translations[SOURCE_LOCALE], previous?.status)
        await ctx.tx.query(
          `insert into entry_translations (entry_id, locale, data, status)
           values ($1, $2, $3, $4)
           on conflict (entry_id, locale) do update set data = excluded.data, status = excluded.status`,
          [row.id, locale, JSON.stringify(draft.translations[locale]), status],
        )
      }
      ctx.report.rows += 1
    }

    const others = await ctx.tx.query<{ id: string; slug: string; data: unknown }>(
      `select id, slug, data from entries
        where collection = $1 and deleted_at is null and is_visible and not (id = any($2::uuid[]))`,
      [collection, rows.map((row) => row.id)],
    )
    for (const other of others) {
      await keep(
        ctx,
        { type: 'entry', id: other.id, key: 'data' },
        { data: other.data, isVisible: true, slug: other.slug },
        { data: other.data, isVisible: false, slug: other.slug },
      )
      await ctx.tx.query(`update entries set is_visible = false, version = version + 1 where id = $1`, [other.id])
      ctx.report.hidden += 1
    }
  }
}

interface PostRow {
  id: string
  slug: string
  status: string
  published_at: string | null
  cover: string
  tags: string[]
  deleted_at: string | null
}

const postMeta = (row: PostRow) => ({
  slug: row.slug,
  status: row.deleted_at ? 'deleted' : row.status,
  publishedAt: row.published_at ? new Date(row.published_at).toISOString() : null,
  cover: row.cover,
  tags: row.tags,
})

async function copyPosts(ctx: Context): Promise<void> {
  const posts = ctx.docs.en.collections.posts ?? []
  const existing = new Map(
    (
      await ctx.tx.query<PostRow>(
        `select id, slug, status, published_at, cover, tags, deleted_at from posts where id = any($1::uuid[])`,
        [posts.map((post) => post.id)],
      )
    ).map((row) => [row.id, row]),
  )
  const slugs = await placeSlugs(
    ctx,
    'posts',
    posts.map((post) => ({ id: post.id, slug: post.slug, previous: existing.get(post.id)?.slug ?? null })),
    '',
    [],
  )

  for (const post of posts) {
    const translated = ctx.docs.ru?.collections.posts?.find((candidate) => candidate.id === post.id)
    const draft = draftPost(post.slug, { en: post.data, ru: translated?.data }, ctx.index)
    const slug = slugs.get(post.id) ?? post.slug
    const before = existing.get(post.id)
    const after = { slug, status: 'published', publishedAt: draft.publishedAt, cover: draft.cover, tags: draft.tags }
    if (before) await keep(ctx, { type: 'post', id: post.id, key: 'meta' }, postMeta(before), after)
    else comeBack(ctx, `The post "${slug}"`)
    await ctx.tx.query(
      `insert into posts (id, slug, status, published_at, cover, tags)
       values ($1, $2, 'published', $3, $4, $5)
       on conflict (id) do update
          set slug = excluded.slug, status = 'published', published_at = excluded.published_at,
              cover = excluded.cover, tags = excluded.tags, deleted_at = null, version = posts.version + 1`,
      [post.id, slug, draft.publishedAt, draft.cover, draft.tags],
    )
    for (const locale of LOCALES) {
      const copy = draft.translations[locale]
      const previous = await ctx.tx.queryOne<{ title: string; excerpt: string; body_html: string; seo: unknown }>(
        `select title, excerpt, body_html, seo from post_translations where post_id = $1 and locale = $2`,
        [post.id, locale],
      )
      await keep(
        ctx,
        { type: 'post', id: post.id, locale },
        previous && { title: previous.title, excerpt: previous.excerpt, bodyHtml: previous.body_html, seo: previous.seo },
        copy,
      )
      await ctx.tx.query(
        `insert into post_translations (post_id, locale, title, excerpt, body_html, seo)
         values ($1, $2, $3, $4, $5, $6)
         on conflict (post_id, locale) do update
            set title = excluded.title, excerpt = excluded.excerpt, body_html = excluded.body_html, seo = excluded.seo`,
        [post.id, locale, copy.title, copy.excerpt, copy.bodyHtml, JSON.stringify(copy.seo)],
      )
      if (locale !== SOURCE_LOCALE) {
        await restoredStatus(ctx.tx, { type: 'post', id: post.id }, 'post', locale, draft.translations[SOURCE_LOCALE])
      }
    }
    ctx.report.posts += 1
  }

  const left = await ctx.tx.queryOne<{ n: number }>(
    `select count(*)::int as n from posts
      where deleted_at is null and status = 'published' and not (id = any($1::uuid[]))`,
    [posts.map((post) => post.id)],
  )
  if (left && left.n > 0) {
    ctx.report.notes.push(
      `${left.n} published ${left.n === 1 ? 'post isn’t' : 'posts aren’t'} in version ${ctx.report.version} and ${left.n === 1 ? 'was' : 'were'} left as ${left.n === 1 ? 'it is' : 'they are'}.`,
    )
  }
}

/** The redirects a publish would carry today. One that leads nowhere isn't on the site, and no version speaks of it. */
async function workingRedirects(tx: Queries): Promise<Redirect[]> {
  const [redirects, book] = [await listRedirects(tx), await readAddressBook(tx)]
  return redirects.filter((redirect) => !redirectProblem(redirect, book))
}

/**
 * The version's redirects, in place of the ones the drafts would publish. A
 * redirect has no history and can't be hidden, so each one removed is named in
 * the report, which the audit log keeps. `working` is read before the pages
 * are copied, which is what makes a redirect from a renamed page stop working.
 */
async function copyRedirects(ctx: Context, working: readonly Redirect[]): Promise<void> {
  await lockRedirects(ctx.tx)
  // English carries each address as the CMS stores it: unprefixed.
  const wanted = ctx.docs.en.redirects ?? []
  for (const redirect of wanted) {
    const written = await ctx.tx.query(
      `insert into redirects (from_path, to_path, permanent) values ($1, $2, $3)
       on conflict (from_path) do update set to_path = excluded.to_path, permanent = excluded.permanent
             where (redirects.to_path, redirects.permanent) is distinct from (excluded.to_path, excluded.permanent)
       returning id`,
      [redirect.from, redirect.to, redirect.permanent],
    )
    ctx.report.redirects += written.length
  }
  const kept = new Set(wanted.map((redirect) => redirect.from))
  for (const redirect of working.filter(({ from }) => !kept.has(from))) {
    await ctx.tx.query(`delete from redirects where id = $1`, [redirect.id])
    ctx.report.redirects += 1
    ctx.report.notes.push(`The redirect from ${redirect.from} to ${redirect.to} isn’t in version ${ctx.report.version}, so it was removed.`)
  }
}
