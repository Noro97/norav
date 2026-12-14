import { z } from 'zod'
import {
  getBlockDefinition,
  LOCALES,
  mergeLocale,
  SOURCE_LOCALE,
  validateBlockContent,
  validateBlockSettings,
} from '@norav/content-schema'
import { queryOne, withTransaction, type Queries } from '@/lib/db'
import { clientIp, requireUser } from '@/lib/auth'
import { audit } from '@/lib/audit'
import { conflict, invalid, isUniqueViolation, notFound, ok, staleVersion } from '@/lib/http'
import { anchorClash } from '@/lib/block-anchors'
import { keepRevision, sectionState, type SectionRow } from '@/lib/revisions'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const patchSchema = z.object({
  /** The version the editor read. A stale one means someone else saved first. */
  version: z.number().int().positive(),
  isVisible: z.boolean().optional(),
  /** Move the section to another page. It lands at the end of that one. */
  pageSlug: z.string().min(1).optional(),
  anchorId: z.string().min(1).max(64).regex(/^[\w-]+$/, 'Letters, digits, hyphens and underscores only, such as case-studies.').nullable().optional(),
  settings: z.unknown().optional(),
  translations: z
    // `stale`: text copied from the source and not translated yet, kept as behind it.
    .array(z.object({ locale: z.enum(LOCALES), content: z.unknown(), stale: z.boolean().optional() }))
    .max(LOCALES.length)
    .optional(),
})

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const { id } = await context.params
  const parsed = patchSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return invalid(parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })))
  }
  const patch = parsed.data

  const block = await queryOne<{ id: string; type: string; page_id: string; anchor_id: string | null }>(
    `select id, type, page_id, anchor_id from blocks where id = $1 and deleted_at is null`,
    [id],
  )
  if (!block) return notFound('Block')

  const anchorSent = Object.prototype.hasOwnProperty.call(patch, 'anchorId')
  const anchor = anchorSent ? (patch.anchorId ?? null) : block.anchor_id

  // Validate everything before writing anything: a rejected save leaves the row
  // exactly as it was.
  if (patch.settings !== undefined) {
    const result = validateBlockSettings(block.type, patch.settings)
    if (!result.ok) return invalid(result.issues.map((i) => ({ ...i, path: `settings.${i.path}` })))
  }
  // A non-source translation is a partial document by design — the fields it
  // does not own live on the source locale. What has to be valid is the result
  // the site will render, so the check runs on the merge, not on the fragment,
  // and on the new source text when the same save carries it.
  const sentSource = patch.translations?.find((t) => t.locale === SOURCE_LOCALE)
  const storedSource = sentSource
    ? undefined
    : await queryOne<{ content: unknown }>(
        `select content from block_translations where block_id = $1 and locale = $2`,
        [id, SOURCE_LOCALE],
      )
  const source = sentSource ? sentSource.content : (storedSource?.content ?? {})
  for (const translation of patch.translations ?? []) {
    const candidate = translation.locale === SOURCE_LOCALE ? translation.content : mergeLocale(source, translation.content)
    const result = validateBlockContent(block.type, candidate)
    if (!result.ok) {
      return invalid(
        result.issues.map((i) => ({ ...i, path: `translations.${translation.locale}.${i.path}` })),
      )
    }
  }

  // One transaction: the version check, the move, every language and their
  // revisions land together or not at all. The version check is the first
  // write, so a stale save stops before touching anything.
  const outcome = await withTransaction(async (tx) => {
    let destination: { id: string; position: number } | null = null
    if (patch.pageSlug) {
      const singleton = getBlockDefinition(block.type)?.singleton ?? false
      const moved = await resolveMove(tx, id, patch.pageSlug, singleton)
      if ('refused' in moved) return moved
      destination = moved.destination
    }

    // The anchor the section will have, on the page it will be on.
    if (anchor && (destination || anchorSent)) {
      const clash = await anchorClash(tx, destination?.id ?? block.page_id, anchor, id)
      if (clash) return { refused: clash }
    }

    const before = await tx.queryOne<SectionRow>(`select settings, is_visible, anchor_id from blocks where id = $1`, [id])
    const updated = await tx.queryOne<{ version: number; updated_at: string } & SectionRow>(
      `update blocks
          set page_id    = coalesce($7::uuid, page_id),
              position   = coalesce($8::numeric, position),
              is_visible = coalesce($3, is_visible),
              anchor_id  = case when $4::boolean then $5 else anchor_id end,
              settings   = coalesce($6::jsonb, settings),
              version    = version + 1
        where id = $1 and version = $2 and deleted_at is null
        returning version, updated_at, settings, is_visible, anchor_id`,
      [
        id,
        patch.version,
        patch.isVisible ?? null,
        anchorSent,
        patch.anchorId ?? null,
        patch.settings === undefined ? null : JSON.stringify(patch.settings),
        destination?.id ?? null,
        destination?.position ?? null,
      ],
    )
    if (!updated) return { refused: staleVersion('section') }
    await keepRevision(tx, { type: 'block', id, key: 'settings' }, {
      before: before && sectionState(before),
      after: sectionState(updated),
      authorId: auth.user.id,
    })

    for (const translation of patch.translations ?? []) {
      const stale = translation.stale === true && translation.locale !== SOURCE_LOCALE
      await saveTranslation(tx, id, translation.locale, translation.content, auth.user.id, stale)
    }

    const statuses = await tx.query<{ locale: string; status: string }>(
      `select locale, status from block_translations where block_id = $1`,
      [id],
    )
    return { updated, statuses: Object.fromEntries(statuses.map((row) => [row.locale, row.status])) }
  }).catch((error: unknown) => {
    if (isUniqueViolation(error)) return { refused: conflict('Another section on that page took this anchor just now. Choose another.') }
    throw error
  })
  if ('refused' in outcome) return outcome.refused
  const { updated, statuses } = outcome

  await audit({
    actorId: auth.user.id,
    action: 'block.update',
    entityType: 'block',
    entityId: id,
    ip: clientIp(request),
    diff: { locales: (patch.translations ?? []).map((t) => t.locale) },
  })

  return ok({ id, version: updated.version, updatedAt: updated.updated_at, statuses })
}

/** The text before this save becomes a revision; the new one is ready, and the others are now behind it. */
async function saveTranslation(
  tx: Queries,
  id: string,
  locale: string,
  content: unknown,
  authorId: string,
  stale = false,
) {
  const previous = await tx.queryOne<{ content: unknown }>(
    `select content from block_translations where block_id = $1 and locale = $2`,
    [id, locale],
  )
  if (previous) {
    await tx.query(
      `insert into revisions (entity_type, entity_id, locale, data, author_id)
       values ('block', $1, $2, $3, $4)`,
      [id, locale, JSON.stringify(previous.content), authorId],
    )
  }

  await tx.query(
    `insert into block_translations (block_id, locale, content, status)
     values ($1, $2, $3, $4)
     on conflict (block_id, locale) do update set content = excluded.content, status = excluded.status`,
    [id, locale, JSON.stringify(content), stale ? 'stale' : 'ready'],
  )

  // Editing the source invalidates the others: they still say the old thing.
  if (locale === SOURCE_LOCALE) {
    await tx.query(
      `update block_translations set status = 'stale'
        where block_id = $1 and locale <> $2 and status = 'ready'`,
      [id, SOURCE_LOCALE],
    )
  }
}

/**
 * A move, resolved before the update so a bad slug fails without touching the
 * row. The block lands at the end of its new page: a fractional position is
 * meaningful only among its own neighbours, and carrying one across would put
 * the section in an arbitrary place.
 */
async function resolveMove(
  tx: Queries,
  id: string,
  pageSlug: string,
  singleton: boolean,
): Promise<{ destination: { id: string; position: number } } | { refused: Response }> {
  // Held until the save ends, so a section added or moved there meanwhile
  // can't slip past the one-per-page check or take the same position.
  const target = await tx.queryOne<{ id: string }>(`select id from pages where slug = $1 for update`, [pageSlug])
  if (!target) return { refused: notFound('Page') }

  const last = await tx.queryOne<{ last: string | null }>(
    // Qualified, and cast in the outer select only: an unqualified order by
    // would bind to a cast output column and sort these numbers as strings.
    `select max(blocks.position)::text as last
       from blocks where page_id = $1 and deleted_at is null and id <> $2`,
    [target.id, id],
  )

  // Only a one-per-page section is refused; a page can hold many of the rest.
  // `b.id <> $2` so that moving a block to the page it is already on is a
  // no-op rather than a refusal to move it onto itself.
  const twin = singleton
    ? await tx.queryOne<{ id: string }>(
        `select b.id from blocks b
          where b.page_id = $1 and b.id <> $2
            and b.type = (select type from blocks where id = $2)
            and b.deleted_at is null`,
        [target.id, id],
      )
    : undefined
  if (twin) return { refused: conflict(`That page already has this section, and it can only appear once.`) }

  return { destination: { id: target.id, position: last?.last ? Number(last.last) + 1000 : 1000 } }
}

/**
 * Soft delete. The row keeps its content and its revisions, and the partial
 * indexes only cover live rows, so the anchor becomes free again immediately.
 */
export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const { id } = await context.params
  // One statement: a second delete of the same section finds nothing to do.
  const block = await queryOne<{ type: string }>(
    `update blocks set deleted_at = now() where id = $1 and deleted_at is null returning type`,
    [id],
  )
  if (!block) return notFound('Block')

  await audit({
    actorId: auth.user.id,
    action: 'block.delete',
    entityType: 'block',
    entityId: id,
    ip: clientIp(request),
    diff: { type: block.type },
  })

  return ok({ id, deleted: true })
}
