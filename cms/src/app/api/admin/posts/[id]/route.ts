import { z } from 'zod'
import { LOCALES, SOURCE_LOCALE, type Locale } from '@norav/content-schema'
import { queryOne, withTransaction, type Queries } from '@/lib/db'
import { clientIp, requireUser } from '@/lib/auth'
import { postMoved } from '@/lib/address-moves'
import { audit } from '@/lib/audit'
import { conflict, invalid, isUniqueViolation, notFound, ok, staleVersion } from '@/lib/http'
import { sanitizePostHtml } from '@/lib/sanitize-post'
import { keepRevision } from '@/lib/revisions'
import { copyChanged, type StoredStatus } from '@/lib/translation-state'
import { reviewStatuses, sourceChanged, sourceFirst, translationSaved } from '@/lib/translation-review'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export interface PostCopy {
  title: string
  excerpt: string
  bodyHtml: string
  seo: { title?: string; description?: string }
}

export interface PostDetail {
  id: string
  slug: string
  status: 'draft' | 'published' | 'archived'
  publishedAt: string | null
  cover: string
  tags: string[]
  version: number
  translations: Partial<Record<string, PostCopy>>
}

async function load(id: string): Promise<PostDetail | undefined> {
  return queryOne<PostDetail>(
    `select p.id, p.slug, p.status, p.published_at as "publishedAt", p.cover, p.tags, p.version,
            coalesce(
              jsonb_object_agg(
                t.locale,
                jsonb_build_object('title', t.title, 'excerpt', t.excerpt, 'bodyHtml', t.body_html, 'seo', t.seo)
              ) filter (where t.locale is not null),
              '{}'::jsonb
            ) as translations
       from posts p
       left join post_translations t on t.post_id = p.id
      where p.id = $1 and p.deleted_at is null
      group by p.id`,
    [id],
  )
}

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const post = await load((await context.params).id)
  if (!post) return notFound('Post')
  return ok({ post })
}

interface MetaRow {
  slug: string
  status: string
  published_at: string | Date | null
  cover: string
  tags: string[]
}

interface CopyRow {
  title: string
  excerpt: string
  body_html: string
  seo: unknown
}

/** A post's own fields, kept under the key `meta`; its copy is kept per language. */
const metaState = (row: MetaRow) => ({
  slug: row.slug,
  status: row.status,
  publishedAt: row.published_at ? new Date(row.published_at).toISOString() : null,
  cover: row.cover,
  tags: row.tags,
})
const copyState = (row: CopyRow) => ({ title: row.title, excerpt: row.excerpt, bodyHtml: row.body_html, seo: row.seo })

const seoSchema = z.object({ title: z.string().max(70).optional(), description: z.string().max(200).optional() })

const patchSchema = z.object({
  version: z.number().int().positive(),
  // One segment: a post lives at /writing/<slug>, never deeper.
  slug: z
    .string()
    .min(1)
    .max(120)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Lowercase words separated by -')
    .optional(),
  status: z.enum(['draft', 'published', 'archived']).optional(),
  publishedAt: z.iso.datetime({ offset: true }).nullable().optional(),
  cover: z.string().max(500).optional(),
  tags: z.array(z.string().trim().toLowerCase().min(1).max(40)).max(8).optional(),
  locale: z.enum(LOCALES).optional(),
  title: z.string().max(200).optional(),
  excerpt: z.string().max(400).optional(),
  bodyHtml: z.string().max(500_000).optional(),
  seo: seoSchema.optional(),
  /** Copy in other languages, saved with the rest. `stale`: text copied from the source and not translated yet. */
  translations: z
    .array(
      z.object({
        locale: z.enum(LOCALES),
        title: z.string().max(200).optional(),
        excerpt: z.string().max(400).optional(),
        bodyHtml: z.string().max(500_000).optional(),
        seo: seoSchema.optional(),
        stale: z.boolean().optional(),
      }),
    )
    .max(LOCALES.length)
    .optional(),
})

type CopyPatch = {
  locale: Locale
  title?: string
  excerpt?: string
  bodyHtml?: string
  seo?: { title?: string; description?: string }
  stale?: boolean
}

/**
 * Saves a post: its own fields and, for one locale, its copy. One request for
 * both, because the editor saves them together and a half-saved post — the new
 * title with the old status — is not a state anybody chose.
 */
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const { id } = await context.params
  const parsed = patchSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return invalid(parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })))
  }
  const patch = parsed.data

  const current = await queryOne<{ status: string; published_at: string | null }>(
    `select status, published_at from posts where id = $1 and deleted_at is null`,
    [id],
  )
  if (!current) return notFound('Post')

  // Publishing without a date means "now". A date already set is kept, so
  // republishing an old post does not move it to the top. Read before the
  // transaction, which is safe: the update only lands on the version this was
  // read at.
  const status = patch.status ?? current.status
  let publishedAt = patch.publishedAt === undefined ? current.published_at : patch.publishedAt
  if (status === 'published' && !publishedAt) publishedAt = new Date().toISOString()

  const copyTouched = ['title', 'excerpt', 'bodyHtml', 'seo'].some(
    (key) => patch[key as keyof typeof patch] !== undefined,
  )
  if (copyTouched && !patch.locale) {
    return invalid([{ path: 'locale', message: 'Say which language this copy is in.' }])
  }
  const copies: CopyPatch[] = sourceFirst([
    ...(copyTouched && patch.locale
      ? [{ locale: patch.locale, title: patch.title, excerpt: patch.excerpt, bodyHtml: patch.bodyHtml, seo: patch.seo }]
      : []),
    ...(patch.translations ?? []),
  ])
  if (new Set(copies.map((copy) => copy.locale)).size !== copies.length) {
    return invalid([{ path: 'translations', message: 'Send each language once.' }])
  }

  // The post's own fields and its copy land together, version check first.
  const refused = await withTransaction(async (tx) => {
    if (patch.slug) {
      const taken = await tx.queryOne<{ id: string }>(
        `select id from posts where slug = $1 and id <> $2 and deleted_at is null`,
        [patch.slug, id],
      )
      if (taken) return conflict(`Another post already lives at /writing/${patch.slug}.`)
    }

    const before = await tx.queryOne<MetaRow>(`select slug, status, published_at, cover, tags from posts where id = $1`, [id])
    const updated = await tx.queryOne<MetaRow>(
      `update posts
          set slug = coalesce($3, slug),
              status = $4,
              published_at = $5,
              cover = coalesce($6, cover),
              tags = coalesce($7, tags),
              version = version + 1
        where id = $1 and version = $2 and deleted_at is null
        returning slug, status, published_at, cover, tags`,
      [id, patch.version, patch.slug ?? null, status, publishedAt, patch.cover ?? null, patch.tags ?? null],
    )
    if (!updated) return staleVersion('post')
    if (before && updated.slug !== before.slug) await postMoved(tx, { id, ...updated }, before.slug)
    await keepRevision(tx, { type: 'post', id, key: 'meta' }, {
      before: before && metaState(before),
      after: metaState(updated),
      authorId: auth.user.id,
    })

    // Read before the source's copy is saved, so a translation sent with new source words is measured against them.
    const statusBefore = await reviewStatuses(tx, { type: 'post', id })
    for (const copy of copies) await saveCopy(tx, id, copy, statusBefore.get(copy.locale) ?? null, auth.user.id)
    return null
  }).catch((error: unknown) => {
    if (isUniqueViolation(error)) return conflict(`Another post took /writing/${patch.slug} just now.`)
    throw error
  })
  if (refused) return refused

  await audit({
    actorId: auth.user.id,
    action: 'post.update',
    entityType: 'post',
    entityId: id,
    ip: clientIp(request),
    diff: {
      ...patch,
      bodyHtml: patch.bodyHtml === undefined ? undefined : `${patch.bodyHtml.length} chars`,
      translations: patch.translations?.map((copy) => copy.locale),
    },
  })

  return ok({ post: await load(id) })
}

/**
 * One language's copy, sanitized. The text before becomes a revision. New
 * words in the source put the translations behind it; a translation saved is
 * ready unless it was behind or holds copied text (`translation-review.ts`).
 */
async function saveCopy(tx: Queries, id: string, copy: CopyPatch, statusBefore: StoredStatus | null, authorId: string) {
  const body = copy.bodyHtml === undefined ? null : sanitizePostHtml(copy.bodyHtml)
  const previous = await tx.queryOne<CopyRow>(
    `select title, excerpt, body_html, seo from post_translations where post_id = $1 and locale = $2`,
    [id, copy.locale],
  )
  const saved = await tx.queryOne<CopyRow>(
    `insert into post_translations (post_id, locale, title, excerpt, body_html, seo)
     values ($1, $2, coalesce($3, ''), coalesce($4, ''), coalesce($5, ''), coalesce($6::jsonb, '{}'))
     on conflict (post_id, locale) do update
        set title     = coalesce($3, post_translations.title),
            excerpt   = coalesce($4, post_translations.excerpt),
            body_html = coalesce($5, post_translations.body_html),
            seo       = coalesce($6::jsonb, post_translations.seo)
     returning title, excerpt, body_html, seo`,
    [id, copy.locale, copy.title ?? null, copy.excerpt ?? null, body, copy.seo ? JSON.stringify(copy.seo) : null],
  )
  const before = previous && copyState(previous)
  const after = saved && copyState(saved)
  await keepRevision(tx, { type: 'post', id, locale: copy.locale }, { before, after, authorId })

  const unit = { type: 'post' as const, id }
  if (copy.locale === SOURCE_LOCALE) {
    if (copyChanged('post', 'post', before, after)) await sourceChanged(tx, unit)
    return
  }
  const source = await tx.queryOne<CopyRow>(
    `select title, excerpt, body_html, seo from post_translations where post_id = $1 and locale = $2`,
    [id, SOURCE_LOCALE],
  )
  await translationSaved(tx, unit, copy.locale, {
    copied: copy.stale === true,
    source: source ? copyState(source) : {},
    authorId,
    statusBefore,
  })
}

/**
 * Soft-deletes a post. It leaves the site with the next publish, and its
 * address is free again for a new one.
 */
export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const { id } = await context.params
  const deleted = await queryOne<{ slug: string }>(
    `update posts set deleted_at = now() where id = $1 and deleted_at is null returning slug`,
    [id],
  )
  if (!deleted) return notFound('Post')

  await audit({
    actorId: auth.user.id,
    action: 'post.delete',
    entityType: 'post',
    entityId: id,
    ip: clientIp(request),
    diff: { slug: deleted.slug },
  })

  return ok({ id, deleted: true })
}
