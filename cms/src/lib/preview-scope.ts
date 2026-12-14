import { BLOCK_REGISTRY, type FormField, type Snapshot } from '@norav/content-schema'
import { queryOne } from './db'
import { ROOT_SLUG, SITE_SLUG, SLUG } from './pages'

/**
 * What a panel's key shows: the page it was opened for and the chrome under
 * every page as drafted, every other page as the site publishes it. The
 * collections, the posts and the settings are drafts, since the page draws
 * them. Nothing published yet means nothing to keep apart: the whole draft.
 */
export function scopeSnapshot(draft: Snapshot, published: Snapshot | null, scope: string): Snapshot {
  if (!published) return draft
  const drafted = new Set([scope, SITE_SLUG])
  const pages = [
    ...published.pages.filter((page) => !drafted.has(page.slug)),
    ...draft.pages.filter((page) => drafted.has(page.slug)),
  ].sort((a, b) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0))
  return { ...draft, pages }
}

/** The page a panel opens for an address the editor asked for: one that is a slug, else the home page. */
export function panelScope(asked: unknown): string {
  return typeof asked === 'string' && SLUG.test(asked) ? asked : ROOT_SLUG
}

function readsCollection(fields: FormField[], key: string): boolean {
  return fields.some((field) => (field.control === 'collection' && field.collection === key) || readsCollection(field.fields ?? [], key))
}

/** The block types that list a collection's rows. */
export function typesReading(key: string): string[] {
  return Object.values(BLOCK_REGISTRY)
    .filter((definition) => readsCollection(definition.form, key))
    .map((definition) => definition.type)
}

/** A page, and the section on it the preview scrolls to. */
export interface PanelPlace {
  slug: string
  block: string | null
}

/**
 * The page that shows a collection's rows, and the section that lists them:
 * a page of its own before the home page and the chrome, which may list only
 * a few (the home page's three roles). A collection nothing lists, such as the
 * menu in the header, opens the home page at the top.
 */
export async function collectionPage(key: string): Promise<PanelPlace> {
  const types = typesReading(key)
  if (types.length === 0) return { slug: ROOT_SLUG, block: null }
  const row = await queryOne<{ slug: string; block: string }>(
    `select p.slug, b.id as block from blocks b join pages p on p.id = b.page_id
      where b.deleted_at is null and b.type = any($1::text[]) and p.status <> 'archived' and p.deleted_at is null
      order by p.slug in ($2, $3), p.status <> 'published', p.slug, b.position
      limit 1`,
    [types, ROOT_SLUG, SITE_SLUG],
  )
  return row ?? { slug: ROOT_SLUG, block: null }
}
