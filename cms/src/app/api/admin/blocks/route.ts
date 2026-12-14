import { z } from 'zod'
import { getBlockDefinition, isBlockType, SOURCE_LOCALE } from '@norav/content-schema'
import { queryOne, withTransaction } from '@/lib/db'
import { clientIp, requireUser } from '@/lib/auth'
import { audit } from '@/lib/audit'
import { conflict, fail, invalid, isUniqueViolation, notFound, ok } from '@/lib/http'
import { anchorClash } from '@/lib/block-anchors'
import { placeAmong } from '@/lib/positions'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const bodySchema = z.object({
  pageSlug: z.string().min(1),
  type: z.string().min(1),
  anchorId: z.string().min(1).max(64).regex(/^[\w-]+$/, 'Letters, digits, hyphens and underscores only, such as case-studies.').nullable().optional(),
  /** Insert after this block. */
  afterId: z.string().uuid().nullable().optional(),
  /** Without `afterId`: at the top of the page, or (the default) at the end. */
  at: z.enum(['start', 'end']).optional(),
})

/** Creates a block from its registry defaults, already translated into the source locale. */
export async function POST(request: Request) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const parsed = bodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return invalid(parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })))
  }
  const { pageSlug, type, anchorId, afterId, at } = parsed.data

  const definition = getBlockDefinition(type)
  if (!definition || !isBlockType(type)) {
    return fail(422, { code: 'unknown_type', message: `No block type "${type}" in the registry.` })
  }

  const page = await queryOne<{ id: string }>(`select id from pages where slug = $1 and deleted_at is null`, [pageSlug])
  if (!page) return notFound('Page')

  // The block and its first translation are one change: a block with no text
  // would render nothing and fail the next publish's check.
  const outcome = await withTransaction<{ refused: Response } | { created: { id: string; position: number } }>(async (tx) => {
    // Two adds at once would both pass the checks below and land on one
    // position. Holding the page's row makes the second wait for the first.
    await tx.query(`select id from pages where id = $1 for update`, [page.id])

    if (anchorId) {
      const clash = await anchorClash(tx, page.id, anchorId, null)
      if (clash) return { refused: clash }
    }

    if (definition.singleton) {
      const existing = await tx.queryOne<{ id: string }>(
        `select id from blocks where page_id = $1 and type = $2 and deleted_at is null`,
        [page.id, type],
      )
      if (existing) return { refused: conflict(`"${definition.label}" can only appear once on a page.`) }
    }

    if (afterId) {
      const anchor = await tx.queryOne<{ id: string }>(
        `select id from blocks where id = $1 and page_id = $2 and deleted_at is null`,
        [afterId, page.id],
      )
      if (!anchor) return { refused: notFound('The section to add after') }
    }

    // Fractional index: land halfway between the neighbours so the rest of the
    // page keeps its positions.
    const bounds = await tx.queryOne<{ first: string | null; last: string | null; anchor: string | null; next: string | null }>(
      // Qualified, and cast in the outer select only: an unqualified order by
      // would bind to a cast output column and sort these numbers as strings,
      // where 2 lands above 10.
      `select
         (select min(blocks.position)::text from blocks where page_id = $1 and deleted_at is null) as first,
         (select max(blocks.position)::text from blocks where page_id = $1 and deleted_at is null) as last,
         (select blocks.position::text from blocks where id = $2::uuid) as anchor,
         (select min(blocks.position)::text from blocks
           where page_id = $1 and deleted_at is null
             and position > (select position from blocks where id = $2::uuid)) as next`,
      [page.id, afterId ?? null],
    )
    const position = placeAmong(bounds, afterId ? 'after' : (at ?? 'end'))

    const created = await tx.queryOne<{ id: string }>(
      `insert into blocks (page_id, type, position, anchor_id, settings)
       values ($1, $2, $3, $4, $5) returning id`,
      [page.id, type, position, anchorId ?? null, JSON.stringify(definition.defaults.settings)],
    )
    if (!created) throw new Error('The block insert returned no row.')

    await tx.query(
      `insert into block_translations (block_id, locale, content, status)
       values ($1, $2, $3, 'draft')`,
      [created.id, SOURCE_LOCALE, JSON.stringify(definition.defaults.content)],
    )
    return { created: { id: created.id, position } }
  }).catch((error: unknown) => {
    if (isUniqueViolation(error)) return { refused: conflict('Another section on that page took this anchor just now. Choose another.') }
    throw error
  })
  if ('refused' in outcome) return outcome.refused
  const created = outcome.created
  const position = created.position

  await audit({
    actorId: auth.user.id,
    action: 'block.create',
    entityType: 'block',
    entityId: created.id,
    ip: clientIp(request),
    diff: { type, position },
  })

  return ok({ id: created.id, type, position }, { status: 201 })
}
