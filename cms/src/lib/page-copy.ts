import type { Queries } from './db'
import { ROOT_SLUG, SITE_SLUG } from './pages'

export type PageCopyOutcome = { kind: 'copied'; id: string; sections: number } | { kind: 'missing' } | { kind: 'refused'; message: string }

/** Why no new page can take this address, or null when it is free. A trashed page still holds its own. */
export async function addressTaken(db: Queries, slug: string): Promise<string | null> {
  const held = await db.queryOne<{ deleted_at: string | null }>(`select deleted_at from pages where slug = $1`, [slug])
  if (!held) return null
  return held.deleted_at
    ? `A page at "${slug}" is in the Trash. Restore it, or delete it for good, first.`
    : `A page at "${slug}" already exists.`
}

/**
 * Copies a page into a new draft at `slug`: its search listing and indexing
 * choices, and every live section in order with all its translations and what
 * each was last reviewed against, so Russian is exactly as far along as it was.
 * Not its canonical, which would point search away from the copy too.
 */
export async function duplicatePage(tx: Queries, sourceSlug: string, slug: string): Promise<PageCopyOutcome> {
  if (sourceSlug === SITE_SLUG) return { kind: 'refused', message: 'The footer under every page can’t be copied into a page.' }
  const source = await tx.queryOne<{ id: string }>(
    `select id from pages where slug = $1 and deleted_at is null for update`,
    [sourceSlug],
  )
  if (!source) return { kind: 'missing' }

  const page = await tx.queryOne<{ id: string }>(
    `insert into pages (slug, status, seo, noindex, in_sitemap)
     select $2, 'draft', seo, noindex, in_sitemap from pages where id = $1
     returning id`,
    [source.id, slug],
  )
  if (!page) throw new Error('The page copy returned no row.')
  await copyReviews(tx, 'seo', source.id, page.id)

  const blocks = await tx.query<{ id: string }>(
    `select id from blocks where page_id = $1 and deleted_at is null order by position`,
    [source.id],
  )
  for (const block of blocks) {
    const copy = await tx.queryOne<{ id: string }>(
      `insert into blocks (page_id, type, position, anchor_id, is_visible, settings)
       select $2, type, position, anchor_id, is_visible, settings from blocks where id = $1
       returning id`,
      [block.id, page.id],
    )
    if (!copy) throw new Error('The section copy returned no row.')
    await tx.query(
      `insert into block_translations (block_id, locale, content, status)
       select $1, locale, content, status from block_translations where block_id = $2`,
      [copy.id, block.id],
    )
    await copyReviews(tx, 'block', block.id, copy.id)
  }
  return { kind: 'copied', id: page.id, sections: blocks.length }
}

async function copyReviews(tx: Queries, unit: 'seo' | 'block', from: string, to: string) {
  await tx.query(
    `insert into translation_reviews (unit_type, unit_id, locale, status, source, reviewed_at, reviewed_by)
     select unit_type, $3, locale, status, source, reviewed_at, reviewed_by
       from translation_reviews where unit_type = $1 and unit_id = $2`,
    [unit, from, to],
  )
}

export type PageTrashOutcome = { kind: 'trashed'; id: string; sections: number } | { kind: 'missing' } | { kind: 'refused'; message: string }

/**
 * Moves a page to the Trash with its sections, which stay on it and come back
 * with it. Its menu items stay too: the site leaves out an item whose page it
 * doesn't have, and the item is there again once the page is restored.
 */
export async function trashPage(tx: Queries, slug: string): Promise<PageTrashOutcome> {
  if (slug === ROOT_SLUG) return { kind: 'refused', message: `"${ROOT_SLUG}" is the address of the site itself and cannot be deleted.` }
  if (slug === SITE_SLUG) {
    return { kind: 'refused', message: `"${SITE_SLUG}" holds what every page ends with. Remove its sections one by one instead.` }
  }
  const page = await tx.queryOne<{ id: string; sections: number }>(
    `update pages set deleted_at = now() where slug = $1 and deleted_at is null
     returning id, (select count(*)::int from blocks where page_id = pages.id and deleted_at is null) as sections`,
    [slug],
  )
  return page ? { kind: 'trashed', id: page.id, sections: page.sections } : { kind: 'missing' }
}
