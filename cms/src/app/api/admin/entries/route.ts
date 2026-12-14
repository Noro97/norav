import { z } from 'zod'
import { getAtPath, getCollectionDefinition, SOURCE_LOCALE } from '@norav/content-schema'
import { query, withTransaction } from '@/lib/db'
import { clientIp, requireUser } from '@/lib/auth'
import { audit } from '@/lib/audit'
import { conflict, fail, invalid, isUniqueViolation, notFound, ok } from '@/lib/http'
import { placeAmong } from '@/lib/positions'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

interface EntryRow {
  id: string
  collection: string
  slug: string
  position: string
  is_visible: boolean
  data: Record<string, unknown>
  version: number
  translations: Record<string, { data: Record<string, unknown>; status: string }>
}

/** Every row of one collection, with all of its translations. */
export async function GET(request: Request) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const collection = new URL(request.url).searchParams.get('collection')
  if (!collection || !getCollectionDefinition(collection)) {
    return fail(422, { code: 'unknown_collection', message: `No collection "${collection}".` })
  }

  const entries = await query<EntryRow>(
    `select e.id, e.collection, e.slug, e.position::text, e.is_visible, e.data, e.version,
            coalesce(
              jsonb_object_agg(t.locale, jsonb_build_object('data', t.data, 'status', t.status))
                filter (where t.locale is not null),
              '{}'::jsonb
            ) as translations
       from entries e
       left join entry_translations t on t.entry_id = e.id
      where e.collection = $1 and e.deleted_at is null
      group by e.id
      order by e.position`,
    [collection],
  )

  return ok({ collection, entries })
}

const createSchema = z.object({
  collection: z.string().min(1),
  /** Insert after this row; omit to append. */
  afterId: z.string().uuid().nullable().optional(),
})

/** Slugs come from the title field, so a new row is addressable straight away. */
function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^\p{Letter}\p{Number}]+/gu, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'entry'
  )
}

export async function POST(request: Request) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const parsed = createSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return invalid(parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })))
  }
  const { collection, afterId } = parsed.data

  const definition = getCollectionDefinition(collection)
  if (!definition) {
    return fail(422, { code: 'unknown_collection', message: `No collection "${collection}".` })
  }

  const title = String(getAtPath(definition.defaults.content, definition.titleField) ?? '')
  const base = slugify(title || definition.key)

  // The row and its first translation are one change. The slug and position
  // are chosen under a lock on the collection, so two quick clicks queue up
  // instead of picking the same ones.
  const outcome = await withTransaction<{ refused: Response } | { created: { id: string; slug: string; position: number } }>(async (tx) => {
    await tx.query(`select pg_advisory_xact_lock(hashtext($1))`, [`entries:${collection}`])
    if (afterId) {
      const anchor = await tx.queryOne<{ id: string }>(
        `select id from entries where id = $1 and collection = $2 and deleted_at is null`,
        [afterId, collection],
      )
      if (!anchor) return { refused: notFound('The entry to add after') }
    }

    const bounds = await tx.queryOne<{ first: string | null; last: string | null; anchor: string | null; next: string | null }>(
      // Qualified, and cast in the outer select only: an unqualified order by
      // would bind to a cast output column and sort these numbers as strings,
      // where 2 lands above 10.
      `select
         (select min(entries.position)::text from entries where collection = $1 and deleted_at is null) as first,
         (select max(entries.position)::text from entries where collection = $1 and deleted_at is null) as last,
         (select entries.position::text from entries where id = $2::uuid) as anchor,
         (select min(entries.position)::text from entries
           where collection = $1 and deleted_at is null
             and position > (select position from entries where id = $2::uuid)) as next`,
      [collection, afterId ?? null],
    )
    const position = placeAmong(bounds, afterId ? 'after' : 'end')

    // A collection can hold many rows created from the same blank defaults.
    const taken = await tx.query<{ slug: string }>(
      `select slug from entries where collection = $1 and slug like $2 and deleted_at is null`,
      [collection, `${base}%`],
    )
    const slugs = new Set(taken.map((row) => row.slug))
    let slug = base
    for (let n = 2; slugs.has(slug); n += 1) slug = `${base}-${n}`

    const created = await tx.queryOne<{ id: string }>(
      `insert into entries (collection, slug, position, data) values ($1, $2, $3, $4) returning id`,
      [collection, slug, position, JSON.stringify(definition.defaults.data)],
    )
    if (!created) throw new Error('The entry insert returned no row.')

    await tx.query(
      `insert into entry_translations (entry_id, locale, data, status) values ($1, $2, $3, 'draft')`,
      [created.id, SOURCE_LOCALE, JSON.stringify(definition.defaults.content)],
    )
    return { created: { id: created.id, slug, position } }
  }).catch((error: unknown) => {
    if (isUniqueViolation(error)) return { refused: conflict('Another entry took that address just now. Try again.') }
    throw error
  })
  if ('refused' in outcome) return outcome.refused
  const { id, slug, position } = outcome.created

  await audit({
    actorId: auth.user.id,
    action: 'entry.create',
    entityType: 'entry',
    entityId: id,
    ip: clientIp(request),
    diff: { collection, slug },
  })

  return ok({ id, collection, slug, position }, { status: 201 })
}
