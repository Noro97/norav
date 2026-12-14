import { z } from 'zod'
import {
  getCollectionDefinition,
  LOCALES,
  mergeLocale,
  SOURCE_LOCALE,
  type Locale,
  validateEntryContent,
  validateEntryData,
} from '@norav/content-schema'
import { queryOne, withTransaction, type Queries } from '@/lib/db'
import { clientIp, requireUser } from '@/lib/auth'
import { audit } from '@/lib/audit'
import { conflict, invalid, isUniqueViolation, notFound, ok, staleVersion } from '@/lib/http'
import { keepRevision } from '@/lib/revisions'
import { reviewedAgainst, savedStatus, sourceFirst } from '@/lib/translation-review'
import { copyChanged, type StoredStatus } from '@/lib/translation-state'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const patchSchema = z.object({
  version: z.number().int().positive(),
  isVisible: z.boolean().optional(),
  slug: z.string().min(1).max(60).optional(),
  /** Non-localized columns: dates, stack, media. */
  data: z.unknown().optional(),
  translations: z
    // `stale`: text copied from the source and not translated yet, kept as behind it.
    .array(z.object({ locale: z.enum(LOCALES), content: z.unknown(), stale: z.boolean().optional() }))
    .max(LOCALES.length)
    .optional(),
})

interface EntryRow {
  data: unknown
  is_visible: boolean
  slug: string
}

/** A row's shared fields, kept under the key `data`: everything but its text. */
const entryState = (row: EntryRow) => ({ data: row.data, isVisible: row.is_visible, slug: row.slug })

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const { id } = await context.params
  const parsed = patchSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return invalid(parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })))
  }
  const patch = parsed.data

  const entry = await queryOne<{ id: string; collection: string }>(
    `select id, collection from entries where id = $1 and deleted_at is null`,
    [id],
  )
  if (!entry) return notFound('Entry')
  if (!getCollectionDefinition(entry.collection)) {
    return invalid([{ path: 'collection', message: `Unknown collection "${entry.collection}".` }])
  }

  // Validate everything before writing anything.
  if (patch.data !== undefined) {
    const result = validateEntryData(entry.collection, patch.data)
    if (!result.ok) return invalid(result.issues.map((i) => ({ ...i, path: `data.${i.path}` })))
  }

  // A non-source translation is partial by design; what must be valid is the
  // merge the site will render, on the new source text when the save carries it.
  const sentSource = patch.translations?.find((t) => t.locale === SOURCE_LOCALE)
  const storedSource = sentSource
    ? undefined
    : await queryOne<{ data: unknown }>(
        `select data from entry_translations where entry_id = $1 and locale = $2`,
        [id, SOURCE_LOCALE],
      )
  const source = sentSource ? sentSource.content : (storedSource?.data ?? {})
  for (const translation of patch.translations ?? []) {
    const candidate = translation.locale === SOURCE_LOCALE ? translation.content : mergeLocale(source, translation.content)
    const result = validateEntryContent(entry.collection, candidate)
    if (!result.ok) {
      return invalid(
        result.issues.map((i) => ({ ...i, path: `translations.${translation.locale}.${i.path}` })),
      )
    }
  }

  // One transaction, version check first: a stale save stops before it writes.
  type Outcome =
    | { refused: Response }
    | { updated: { version: number; slug: string }; statuses: Record<string, string> }
  const outcome = await withTransaction<Outcome>(async (tx) => {
    if (patch.slug) {
      // The unique index would refuse it anyway, as a 500.
      const taken = await tx.queryOne<{ id: string }>(
        `select id from entries
          where collection = $1 and slug = $2 and id <> $3 and deleted_at is null`,
        [entry.collection, patch.slug, id],
      )
      if (taken) return { refused: conflict(`Another entry already uses the address "${patch.slug}".`) }
    }

    const before = await tx.queryOne<EntryRow>(`select data, is_visible, slug from entries where id = $1`, [id])
    const updated = await tx.queryOne<{ version: number } & EntryRow>(
      `update entries
          set is_visible = coalesce($3, is_visible),
              slug       = coalesce($4, slug),
              data       = coalesce($5::jsonb, data),
              version    = version + 1
        where id = $1 and version = $2 and deleted_at is null
        returning version, slug, data, is_visible`,
      [
        id,
        patch.version,
        patch.isVisible ?? null,
        patch.slug ?? null,
        patch.data === undefined ? null : JSON.stringify(patch.data),
      ],
    )
    if (!updated) return { refused: staleVersion('entry') }
    await keepRevision(tx, { type: 'entry', id, key: 'data' }, {
      before: before && entryState(before),
      after: entryState(updated),
      authorId: auth.user.id,
    })

    // Each translation's status before this save: one sent with new source
    // words is measured against them, not put behind by them.
    const statusRows = await tx.query<{ locale: string; status: StoredStatus }>(
      `select locale, status from entry_translations where entry_id = $1`,
      [id],
    )
    const statusBefore = new Map(statusRows.map((row) => [row.locale, row.status]))
    for (const translation of sourceFirst(patch.translations ?? [])) {
      await saveTranslation(tx, { id, kind: entry.collection }, translation, statusBefore.get(translation.locale), auth.user.id)
    }

    const statuses = await tx.query<{ locale: string; status: string }>(
      `select locale, status from entry_translations where entry_id = $1`,
      [id],
    )
    return { updated, statuses: Object.fromEntries(statuses.map((row) => [row.locale, row.status])) }
  }).catch((error: unknown) => {
    if (isUniqueViolation(error)) return { refused: conflict(`Another entry took the address "${patch.slug}" just now.`) }
    throw error
  })
  if ('refused' in outcome) return outcome.refused
  const { updated, statuses } = outcome

  await audit({
    actorId: auth.user.id,
    action: 'entry.update',
    entityType: 'entry',
    entityId: id,
    ip: clientIp(request),
    diff: { locales: (patch.translations ?? []).map((t) => t.locale) },
  })

  return ok({ id, version: updated.version, slug: updated.slug, statuses })
}

/**
 * The text before this save becomes a revision. Saving the source with new
 * words puts the others behind it; a translation behind it stays behind until
 * it is marked reviewed, and any other is ready, reviewed against the source
 * as it is now (`translation-review.ts`).
 */
async function saveTranslation(
  tx: Queries,
  entry: { id: string; kind: string },
  translation: { locale: string; content: unknown; stale?: boolean },
  statusBefore: StoredStatus | undefined,
  authorId: string,
) {
  const { id } = entry
  const { locale, content } = translation
  const previous = await tx.queryOne<{ data: unknown }>(
    `select data from entry_translations where entry_id = $1 and locale = $2`,
    [id, locale],
  )
  // Autosave sends every pause in typing; one edit's saves keep one revision.
  await keepRevision(tx, { type: 'entry', id, locale }, { before: previous?.data, after: content, authorId })

  const isSource = locale === SOURCE_LOCALE
  const status = isSource ? 'ready' : savedStatus(statusBefore, translation.stale === true)
  await tx.query(
    `insert into entry_translations (entry_id, locale, data, status)
     values ($1, $2, $3, $4)
     on conflict (entry_id, locale) do update set data = excluded.data, status = excluded.status`,
    [id, locale, JSON.stringify(content), status],
  )

  if (isSource) {
    if (!copyChanged('entry', entry.kind, previous?.data, content)) return
    await tx.query(
      `update entry_translations set status = 'stale'
        where entry_id = $1 and locale <> $2 and status = 'ready'`,
      [id, SOURCE_LOCALE],
    )
    return
  }
  if (status === 'ready') {
    const source = await tx.queryOne<{ data: unknown }>(
      `select data from entry_translations where entry_id = $1 and locale = $2`,
      [id, SOURCE_LOCALE],
    )
    await reviewedAgainst(tx, { type: 'entry', id }, locale as Locale, source?.data ?? {}, authorId)
  }
}

/** Soft delete — the row keeps its content and its revisions, and frees its slug. */
export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const { id } = await context.params
  // One statement: a second delete of the same row finds nothing to do.
  const entry = await queryOne<{ collection: string; slug: string }>(
    `update entries set deleted_at = now() where id = $1 and deleted_at is null returning collection, slug`,
    [id],
  )
  if (!entry) return notFound('Entry')

  await audit({
    actorId: auth.user.id,
    action: 'entry.delete',
    entityType: 'entry',
    entityId: id,
    ip: clientIp(request),
    diff: { collection: entry.collection, slug: entry.slug },
  })

  return ok({ id, deleted: true })
}
