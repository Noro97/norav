import { query, type Queries } from './db'
import { mediaRefId } from './media-refs'
import { htmlMediaIds } from './post-html'

/**
 * Where content can name a library file, as [table, jsonb column, key column].
 *
 * Six places: a block's settings, a collection entry's data, either one's
 * translated copy, a page's search listing (its share image) and the site
 * settings (the profile). Anything that walks content looking for files has to
 * walk all six, and forgetting one is a silent half-migration, or a delete that
 * says "not used anywhere" about the share image. So this list has one home.
 * Posts are text, not JSON, and `findUsage` reads them on its own.
 *
 * Content in the Trash counts too: it can be restored, and would come back
 * naming a file that has gone.
 */
export const REFERENCE_SITES = [
  { table: 'blocks', column: 'settings', key: 'id', translated: false },
  { table: 'block_translations', column: 'content', key: 'block_id', translated: true },
  { table: 'entries', column: 'data', key: 'id', translated: false },
  { table: 'entry_translations', column: 'data', key: 'entry_id', translated: true },
  { table: 'pages', column: 'seo', key: 'id', translated: false },
  { table: 'settings', column: 'value', key: 'key', translated: false },
] as const

type Site = (typeof REFERENCE_SITES)[number]

/** Replace every occurrence of a string anywhere in a JSON value. */
export function replaceDeep(value: unknown, from: string, to: string): unknown {
  if (typeof value === 'string') return value === from ? to : value
  if (Array.isArray(value)) return value.map((item) => replaceDeep(item, from, to))
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, replaceDeep(v, from, to)]),
    )
  }
  return value
}

/**
 * Point every reference to `from` at `to` instead. `db` is the connection to
 * write through: a replacement passes its transaction.
 *
 * Returns how many rows changed, which is what tells a caller whether a
 * replacement actually reached the content or quietly matched nothing.
 */
export async function repointReferences(from: string, to: string, db: Pick<Queries, 'query'> = { query }): Promise<number> {
  let changed = 0

  for (const site of REFERENCE_SITES) {
    const rows = await db.query<{ key: string; value: unknown; locale?: string }>(
      `select ${site.key} as key, ${site.column} as value${site.translated ? ', locale' : ''}
         from ${site.table} where ${site.column}::text like $1`,
      [`%${from}%`],
    )

    for (const row of rows) {
      const next = replaceDeep(row.value, from, to)
      await db.query(
        `update ${site.table} set ${site.column} = $1 where ${site.key} = $2` + (site.translated ? ' and locale = $3' : ''),
        site.translated ? [JSON.stringify(next), row.key, row.locale] : [JSON.stringify(next), row.key],
      )
      changed++
    }
  }

  return changed
}

/** Every `"media:<id>"` and every quoted address in a JSON text: what it could be naming. */
const QUOTED_REF = /"media:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})"/gi
const QUOTED_ADDRESS = /"((?:https?:)?\/[^"\\]*)"/g

function namedIn(text: string): { ids: string[]; addresses: string[] } {
  return {
    ids: [...text.matchAll(QUOTED_REF)].map((match) => match[1]!.toLowerCase()),
    addresses: [...text.matchAll(QUOTED_ADDRESS)].map((match) => match[1]!),
  }
}

const inTrash = (place: string, trashed: boolean) => (trashed ? `${place} (in the Trash)` : place)

/** How each row of a site reads to a person: "home · bento_grid", "lab · gaze", "contact · share image". */
async function labeller(): Promise<(site: Site, key: string) => string> {
  const blocks = await query<{ id: string; type: string; slug: string; trashed: boolean }>(
    `select b.id, b.type, p.slug, (b.deleted_at is not null or p.deleted_at is not null) as trashed
       from blocks b join pages p on p.id = b.page_id`,
  )
  const entries = await query<{ id: string; collection: string; slug: string; trashed: boolean }>(
    `select id, collection, slug, deleted_at is not null as trashed from entries`,
  )
  const pages = await query<{ id: string; slug: string; trashed: boolean }>(
    `select id, slug, deleted_at is not null as trashed from pages`,
  )
  const block = new Map(blocks.map((row) => [row.id, inTrash(`${row.slug} · ${row.type}`, row.trashed)]))
  const entry = new Map(entries.map((row) => [row.id, inTrash(`${row.collection} · ${row.slug}`, row.trashed)]))
  const page = new Map(pages.map((row) => [row.id, inTrash(`${row.slug} · share image`, row.trashed)]))

  return (site, key) => {
    if (site.table.startsWith('block')) return block.get(key) ?? 'a block'
    if (site.table.startsWith('entr')) return entry.get(key) ?? 'an entry'
    if (site.table === 'pages') return page.get(key) ?? 'a page'
    return `settings · ${key}`
  }
}

/**
 * What names each library file, as labels a person can act on, keyed by id.
 *
 * The point is the moment before a delete: "used by home · bento_grid" is the
 * difference between removing a spare copy and removing the photo on the live
 * site. A file is named either by its `media:<id>` reference or, in content
 * written before references, by its URL; both count. Deduplicated per place: a
 * file used in both translations of one block is one place, not two.
 *
 * One pass over the content, whatever the number of files.
 */
export async function findUsage(files: { id: string; url: string }[]): Promise<Map<string, string[]>> {
  if (files.length === 0) return new Map()
  const wanted = new Set(files.map((file) => file.id))
  const byAddress = new Map(files.map((file) => [file.url, file.id]))
  const usage = new Map<string, Set<string>>()
  const add = (id: string, place: string) => usage.set(id, (usage.get(id) ?? new Set()).add(place))
  const label = await labeller()

  for (const site of REFERENCE_SITES) {
    const rows = await query<{ key: string; text: string }>(
      `select ${site.key} as key, ${site.column}::text as text from ${site.table}`,
    )
    for (const row of rows) {
      // Cheap first: most rows name no file at all.
      if (!row.text.includes('media:') && !row.text.includes('/')) continue
      const { ids, addresses } = namedIn(row.text)
      const named = new Set([
        ...ids.filter((id) => wanted.has(id)),
        ...addresses.flatMap((address) => byAddress.get(address) ?? []),
      ])
      for (const id of named) add(id, label(site, row.key))
    }
  }

  // Posts are text columns, not JSON, and name files only by reference: a
  // cover field, and images inside the body.
  const posts = await query<{ slug: string; trashed: boolean; cover: string; bodies: string[] }>(
    `select p.slug, p.deleted_at is not null as trashed, p.cover, coalesce(array_agg(t.body_html) filter (where t.body_html is not null), '{}') as bodies
       from posts p left join post_translations t on t.post_id = p.id
      group by p.id`,
  )
  for (const post of posts) {
    const named = [mediaRefId(post.cover), ...post.bodies.flatMap(htmlMediaIds)]
    for (const id of named) if (id && wanted.has(id)) add(id, inTrash(`post · ${post.slug}`, post.trashed))
  }

  // A picture chosen as a video's poster is used wherever the video is.
  const videos = await query<{ poster_id: string; name: string }>(
    `select poster_id, coalesce(nullif(name, ''), regexp_replace(url, '^.*/', '')) as name
       from media where poster_id = any($1::uuid[]) and deleted_at is null`,
    [[...wanted]],
  )
  for (const video of videos) add(video.poster_id, `library · poster of ${video.name}`)

  return new Map([...usage].map(([id, places]) => [id, [...places].sort()]))
}
