import { z } from 'zod'
import { LOCALES, SOURCE_LOCALE, type Locale } from '@norav/content-schema'
import { query, queryOne, withTransaction, type Queries } from '@/lib/db'
import { clientIp, requireUser } from '@/lib/auth'
import { audit } from '@/lib/audit'
import { conflict, fail, invalid, isUniqueViolation, notFound, ok } from '@/lib/http'
import { isFixedPage, pagePath, ROOT_SLUG, SLUG } from '@/lib/pages'
import { mediaRefId } from '@/lib/media-refs'
import { addressTaken, trashPage } from '@/lib/page-copy'
import { canonicalProblem, readAddressBook, tidyAddress } from '@/lib/redirects'
import { keepRevision } from '@/lib/revisions'
import { copyChanged } from '@/lib/translation-state'
import { reviewStatuses, sourceChanged, translationSaved } from '@/lib/translation-review'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

interface BlockRow {
  id: string
  type: string
  position: string
  anchor_id: string | null
  is_visible: boolean
  settings: Record<string, unknown>
  version: number
  updated_at: string
  translations: Record<string, { content: Record<string, unknown>; status: string }>
}

const PAGE_COLUMNS = `id, slug, status, seo, canonical, noindex, in_sitemap as "inSitemap"`

/** The editor's read model: a page with its blocks and every translation. A page in the trash isn't there. */
export async function GET(request: Request, context: { params: Promise<{ slug: string[] }> }) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const { slug } = await context.params
  const path = slug.join('/')
  const page = await queryOne<PageRow>(`select ${PAGE_COLUMNS} from pages where slug = $1 and deleted_at is null`, [path])
  if (!page) return notFound('Page')

  const blocks = await query<BlockRow>(
    `select b.id, b.type, b.position::text, b.anchor_id, b.is_visible, b.settings, b.version, b.updated_at,
            coalesce(
              jsonb_object_agg(t.locale, jsonb_build_object('content', t.content, 'status', t.status))
                filter (where t.locale is not null),
              '{}'::jsonb
            ) as translations
       from blocks b
       left join block_translations t on t.block_id = b.id
      where b.page_id = $1 and b.deleted_at is null
      group by b.id
      order by b.position`,
    [page.id],
  )

  return ok({ page, blocks })
}

/**
 * Link previews show PNG and JPEG everywhere, GIF in most places, and drop SVG.
 * A path or URL whose extension says otherwise is refused here; a library file
 * is checked by its type once the request has passed this.
 */
const PREVIEW_TYPES = ['image/png', 'image/jpeg', 'image/gif']
const PREVIEW_EXTENSION = /\.(png|jpe?g|gif)$/i
const ANY_EXTENSION = /\.[a-z0-9]+$/i

const shareImage = z
  .string()
  .max(500)
  .refine(
    (value) => !value || mediaRefId(value) !== null || value.startsWith('/') || value.startsWith('https://'),
    'Choose a file, or type a path like /og/work.png or an https:// address.',
  )
  .refine((value) => {
    const file = value.split(/[?#]/)[0]?.replace(/^https:\/\/[^/]+/, '').split('/').pop() ?? ''
    return mediaRefId(value) !== null || !ANY_EXTENSION.test(file) || PREVIEW_EXTENSION.test(file)
  }, 'Link previews drop SVG and most other formats. Use a PNG or JPEG, 1200 × 630.')

const seoSchema = z.record(
  z.string(),
  z.object({
    title: z.string().max(70).optional(),
    description: z.string().max(200).optional(),
    /** The page's own link-preview image. Empty means the site's card. */
    ogImage: shareImage.optional(),
    ogImageAlt: z.string().max(200).optional(),
  }),
)

const patchSchema = z
  .object({
    slug: z.string().min(1).max(120).regex(SLUG, 'Lowercase words separated by - and /').optional(),
    status: z.enum(['draft', 'published', 'archived']).optional(),
    /** Per locale: { en: { title, description }, ru: {...} }. */
    seo: seoSchema.optional(),
    /** Languages whose listing holds words copied from the source, not translated yet. */
    seoCopied: z.array(z.enum(LOCALES)).max(LOCALES.length).optional(),
    /** The address search should count as this page's: a page or post of the site, or https. Empty for its own. */
    canonical: z.string().trim().max(300).optional(),
    noindex: z.boolean().optional(),
    inSitemap: z.boolean().optional(),
    /** With a new slug: a permanent redirect from the old address to the new one. */
    redirectOld: z.boolean().optional(),
  })
  .refine((body) => Object.keys(body).length > 0, 'Nothing to change')

/**
 * Renames a page, changes what it publishes as, edits its search listing or
 * how search treats it. A rename moves what points at the old address: menu
 * items, redirects and other pages' canonicals, and with `redirectOld` sends
 * the old address on to the new one.
 */
export async function PATCH(request: Request, context: { params: Promise<{ slug: string[] }> }) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const { slug } = await context.params
  const path = slug.join('/')
  const parsed = patchSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return invalid(parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })))
  }
  const body = parsed.data

  const page = await queryOne<PageRow>(`select ${PAGE_COLUMNS} from pages where slug = $1 and deleted_at is null`, [path])
  if (!page) return notFound('Page')

  for (const [locale, listing] of Object.entries(body.seo ?? {})) {
    const id = mediaRefId(listing.ogImage)
    if (!id) continue
    const file = await queryOne<{ mime: string }>(`select mime from media where id = $1 and deleted_at is null`, [id])
    const reason = !file
      ? 'That file is no longer in the media library.'
      : PREVIEW_TYPES.includes(file.mime)
        ? null
        : 'Link previews drop SVG and most other formats. Use a PNG or JPEG, 1200 × 630.'
    if (reason) return invalid([{ path: `seo.${locale}.ogImage`, message: reason }])
  }

  // The site finds these two by name. Renaming one, or taking it off, would
  // leave the site without its front page or its footer.
  if (isFixedPage(path)) {
    const what = path === ROOT_SLUG ? 'is the site’s front page' : 'holds what every page ends with'
    if (body.slug && body.slug !== path) return fail(422, { code: 'root_page', message: `"${path}" ${what} and cannot be renamed.` })
    if (body.status && body.status !== 'published') {
      return fail(422, { code: 'root_page', message: `"${path}" ${what}, so it stays published.` })
    }
  }

  const renamed = body.slug && body.slug !== path ? body.slug : null
  if (renamed) {
    const taken = await addressTaken({ query, queryOne }, renamed)
    if (taken) return conflict(taken)
  }

  // Its own address, before or after a rename, is no override: stored as none.
  let canonical: string | undefined
  if (body.canonical !== undefined) {
    const tidy = tidyAddress(body.canonical)
    const own = pagePath(renamed ?? path)
    canonical = tidy === own || tidy === pagePath(path) ? '' : tidy
    const problem = canonicalProblem(canonical, await readAddressBook({ query, queryOne }))
    if (problem) return invalid([{ path: 'canonical', message: problem }])
  }

  // One transaction for the rename and everything that names the page by its
  // address: a rename whose repoint does not land leaves the menu, a redirect
  // or a canonical pointing at a page that no longer answers. The revision and
  // the listing's translations land in the same transaction.
  const updated = await withTransaction(async (tx) => {
    const locked = await tx.queryOne<PageRow>(
      `select ${PAGE_COLUMNS} from pages where id = $1 and deleted_at is null for update`,
      [page.id],
    )
    if (!locked) return undefined
    const row = await tx.queryOne<PageRow>(
      `update pages
          set slug       = coalesce($2, slug),
              status     = coalesce($3, status),
              -- Merged, not replaced: a request carrying one locale must not
              -- drop the other. Shallow, so { en: {...} } does replace all of
              -- en — which is what the editor sends, a whole locale at a time.
              seo        = case when $4::jsonb is null then seo else seo || $4::jsonb end,
              canonical  = coalesce($5, canonical),
              noindex    = coalesce($6, noindex),
              in_sitemap = coalesce($7, in_sitemap)
        where id = $1
        returning ${PAGE_COLUMNS}`,
      [
        locked.id,
        renamed,
        body.status ?? null,
        body.seo ? JSON.stringify(body.seo) : null,
        canonical ?? null,
        body.noindex ?? null,
        body.inSitemap ?? null,
      ],
    )
    if (!row) return undefined
    if (renamed) await repoint(tx, locked, renamed, body.redirectOld === true)
    await keepRevision(tx, { type: 'page', id: locked.id }, { before: revisionOf(locked), after: revisionOf(row), authorId: auth.user.id })
    if (body.seo) await listingSaved(tx, locked.id, locked.seo, row.seo, body.seoCopied ?? [], auth.user.id)
    return row
  }).catch((error: unknown) => {
    // Another rename or a new page took the address between the check above and this write.
    if (isUniqueViolation(error) && renamed) return 'taken' as const
    throw error
  })
  if (updated === 'taken') return conflict(`A page at "${renamed}" already exists.`)

  await audit({
    actorId: auth.user.id,
    action: 'page.update',
    entityType: 'page',
    entityId: page.id,
    ip: clientIp(request),
    diff: body,
  })

  return ok({ page: updated })
}

type Listings = Partial<Record<Locale, Record<string, unknown>>>

interface PageRow {
  id: string
  slug: string
  status: string
  seo: unknown
  canonical: string
  noindex: boolean
  inSitemap: boolean
}

/** What a page revision keeps: everything Page settings edits. */
function revisionOf(page: PageRow) {
  const { slug, status, seo, canonical, noindex, inSitemap } = page
  return { slug, status, seo, canonical, noindex, inSitemap }
}

/**
 * Points everything that named the old address at the new one: menu items
 * (by slug), redirects and canonicals (by path). With `redirect`, the old
 * address of a published page sends its readers on, as a permanent redirect,
 * since someone may have it in a bookmark or a search result.
 *
 * Under the redirects' lock, as the Redirects screen's writes are. A redirect
 * from the new address goes: the page answers there now, and pointing it at
 * the old address would leave a loop once the old one leads back here. One an
 * editor already made from the old address is left as it is.
 */
async function repoint(tx: Queries, before: PageRow, slug: string, redirect: boolean) {
  const from = pagePath(before.slug)
  const to = pagePath(slug)
  await tx.query(`select pg_advisory_xact_lock(hashtext('redirects'))`)
  await tx.query(
    `update entries set data = jsonb_set(data, '{page}', to_jsonb($2::text))
      where collection = 'navigation' and data ->> 'page' = $1 and deleted_at is null`,
    [before.slug, slug],
  )
  await tx.query(`delete from redirects where from_path = $1`, [to])
  await tx.query(`update redirects set to_path = $2 where to_path = $1`, [from, to])
  await tx.query(`update pages set canonical = $2 where canonical = $1`, [from, to])
  if (redirect && before.status === 'published') {
    await tx.query(
      `insert into redirects (from_path, to_path, permanent, note) values ($1, $2, true, $3)
       on conflict (from_path) do nothing`,
      [from, to, `The page moved to ${to}.`],
    )
  }
}

/**
 * A search listing's translations after a save: new words in the source put
 * them behind it, and a translation whose words changed is ready or stays
 * behind, as a section's does (`translation-review.ts`).
 */
async function listingSaved(
  tx: Queries,
  pageId: string,
  before: unknown,
  after: unknown,
  copied: readonly Locale[],
  authorId: string,
) {
  const old = (before ?? {}) as Listings
  const now = (after ?? {}) as Listings
  const unit = { type: 'seo' as const, id: pageId }
  // Read before the source's change below, so a translation sent with new source words is measured against them.
  const statusBefore = await reviewStatuses(tx, unit)
  if (copyChanged('seo', 'seo', old[SOURCE_LOCALE], now[SOURCE_LOCALE])) await sourceChanged(tx, unit)
  for (const locale of LOCALES) {
    if (locale === SOURCE_LOCALE || !copyChanged('seo', 'seo', old[locale], now[locale])) continue
    await translationSaved(tx, unit, locale, {
      copied: copied.includes(locale),
      source: now[SOURCE_LOCALE] ?? {},
      authorId,
      statusBefore: statusBefore.get(locale) ?? null,
    })
  }
}

/**
 * Moves a page to the Trash with its sections, which come back with it. The
 * home page stays. Deleting for good happens in the Trash, past the guards a
 * delete always had.
 */
export async function DELETE(request: Request, context: { params: Promise<{ slug: string[] }> }) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const { slug } = await context.params
  const path = slug.join('/')
  const outcome = await withTransaction((tx) => trashPage(tx, path))
  if (outcome.kind === 'missing') return notFound('Page')
  if (outcome.kind === 'refused') return fail(422, { code: 'root_page', message: outcome.message })

  await audit({
    actorId: auth.user.id,
    action: 'page.trash',
    entityType: 'page',
    entityId: outcome.id,
    ip: clientIp(request),
    diff: { slug: path, sections: outcome.sections },
  })

  return ok({ trashed: path, id: outcome.id, sections: outcome.sections })
}
