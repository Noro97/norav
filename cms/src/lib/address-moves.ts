import type { Queries } from './db'
import { pagePath } from './pages'

/**
 * What names a page or a post by its address, and follows it when the address
 * changes: menu items, work-list cards, redirects and other pages' canonicals.
 * Everything runs in the rename's own transaction, so a rename whose links
 * don't land doesn't land either.
 */

/** Redirects are written by several routes; each takes this first, so none decides on a list another is changing. */
export async function lockRedirects(tx: Queries): Promise<void> {
  await tx.query(`select pg_advisory_xact_lock(hashtext('redirects'))`)
}

/** The list in each block type whose rows name a page by its slug, in `page`: a work list's cards. */
export const PAGE_LISTS: Readonly<Record<string, string>> = { work_index: 'items' }

/** A section's content with the renamed pages its rows name at their new slugs. */
export function withMovedPages<T extends Record<string, unknown>>(
  type: string,
  content: T,
  moved: ReadonlyMap<string, string>,
): T {
  const list = Object.hasOwn(PAGE_LISTS, type) ? PAGE_LISTS[type]! : undefined
  const rows = list ? content[list] : undefined
  if (!list || !Array.isArray(rows)) return content
  return {
    ...content,
    [list]: rows.map((row: unknown) => {
      const page = (row as { page?: unknown } | null)?.page
      const to = typeof page === 'string' ? moved.get(page) : undefined
      return to ? { ...(row as Record<string, unknown>), page: to } : row
    }),
  }
}

/** Moves the cards that open a renamed page, in every language, and in sections in the Trash, which can come back. */
async function moveCards(tx: Queries, from: string, to: string): Promise<void> {
  const rows = await tx.query<{ block_id: string; locale: string; type: string; content: Record<string, unknown> }>(
    `select t.block_id, t.locale, b.type, t.content
       from block_translations t join blocks b on b.id = t.block_id
      where b.type = any($1::text[])`,
    [Object.keys(PAGE_LISTS)],
  )
  const slugs = new Map([[from, to]])
  const changed = new Set<string>()
  for (const row of rows) {
    const content = withMovedPages(row.type, row.content, slugs)
    if (JSON.stringify(content) === JSON.stringify(row.content)) continue
    await tx.query(`update block_translations set content = $3 where block_id = $1 and locale = $2`, [
      row.block_id,
      row.locale,
      JSON.stringify(content),
    ])
    changed.add(row.block_id)
  }
  // An editor that has the section open holds the old address: its next save is refused, not written back.
  if (changed.size > 0) {
    await tx.query(`update blocks set version = version + 1 where id = any($1::uuid[])`, [[...changed]])
  }
}

/**
 * Points redirects and canonicals from one path at another. A redirect that
 * starts at the new address goes when something `answers` there now, and when
 * it leads to the old address: moved with the rest, it would lead to itself.
 */
async function movePath(tx: Queries, from: string, to: string, answers: boolean): Promise<void> {
  await lockRedirects(tx)
  await tx.query(`delete from redirects where from_path = $1 and ($2 or to_path = $3)`, [to, answers, from])
  await tx.query(`update redirects set to_path = $2 where to_path = $1`, [from, to])
  await tx.query(`update pages set canonical = $2 where canonical = $1`, [from, to])
}

/** A permanent redirect from an address readers may have. One an editor already made from it is left as it is. */
async function sendOn(tx: Queries, from: string, to: string, what: 'page' | 'post'): Promise<void> {
  await tx.query(
    `insert into redirects (from_path, to_path, permanent, note) values ($1, $2, true, $3)
     on conflict (from_path) do nothing`,
    [from, to, `The ${what} moved to ${to}.`],
  )
}

/**
 * After a page's rename. With `redirect`, the old address of a published page
 * sends its readers on, since someone may have it in a bookmark or a search
 * result.
 */
export async function pageMoved(
  tx: Queries,
  before: { slug: string; status: string },
  slug: string,
  redirect: boolean,
): Promise<void> {
  const from = pagePath(before.slug)
  const to = pagePath(slug)
  await tx.query(
    `update entries set data = jsonb_set(data, '{page}', to_jsonb($2::text))
      where collection = 'navigation' and data ->> 'page' = $1 and deleted_at is null`,
    [before.slug, slug],
  )
  await moveCards(tx, before.slug, slug)
  await movePath(tx, from, to, true)
  if (redirect && before.status === 'published') await sendOn(tx, from, to, 'page')
}

const postPath = (slug: string) => `/writing/${slug}`

/**
 * After a post's address changed. Readers have the address the live version
 * gives it, so that is the one sent on: a post that was never out leaves
 * nothing behind, and neither does an address tried between two publishes.
 */
export async function postMoved(
  tx: Queries,
  post: { id: string; slug: string; status: string },
  before: string,
): Promise<void> {
  const to = postPath(post.slug)
  await movePath(tx, postPath(before), to, post.status === 'published')
  const live = await tx.queryOne<{ slug: string }>(
    `select post ->> 'slug' as slug
       from (select payload from publications order by publications.version desc limit 1) latest,
            jsonb_array_elements(coalesce(latest.payload #> '{locales,en,collections,posts}', '[]'::jsonb)) post
      where post ->> 'id' = $1`,
    [post.id],
  )
  if (live && live.slug !== post.slug) await sendOn(tx, postPath(live.slug), to, 'post')
}
