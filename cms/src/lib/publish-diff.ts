export interface PublishChange {
  path: string
  before?: unknown
  after?: unknown
}

/** These change on every publish, at the top and on each locale, so they say nothing about the content. */
const IGNORED = new Set(['version', 'publishedAt', 'checksum'])
const HOLDS_STAMPS = /^(locales\.[^.]+)?$/

/**
 * A language's pages, compared by slug: they sit in slug order, so a page
 * added or left out mid-list would shift every index after it and read as a
 * change to each page that follows.
 */
const PAGE_LIST = /^locales\.[^.]+\.pages$/

/**
 * What a publish would change, field by field. Publish validation checks shape and
 * not truth, so reading this list is the only check on what's about to go live.
 */
export function diffPublications(before: unknown, after: unknown, path = ''): PublishChange[] {
  if (Object.is(before, after)) return []

  if (PAGE_LIST.test(path)) {
    const was = bySlug(before)
    const now = bySlug(after)
    if (was && now) {
      const slugs = [...new Set([...was.keys(), ...now.keys()])]
      return slugs.flatMap((slug) => diffPublications(was.get(slug), now.get(slug), `${path}[${slug}]`))
    }
  }

  if (Array.isArray(before) && Array.isArray(after)) {
    const length = Math.max(before.length, after.length)
    return Array.from({ length }, (_, index) => diffPublications(before[index], after[index], `${path}[${index}]`)).flat()
  }

  if (isRecord(before) && isRecord(after)) {
    const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])]
    return keys
      .filter((key) => !(HOLDS_STAMPS.test(path) && IGNORED.has(key)))
      .flatMap((key) => diffPublications(before[key], after[key], path ? `${path}.${key}` : key))
  }

  return [{ path, before, after }]
}

/** The list by slug, or null if it isn't a list of items with one slug each. */
function bySlug(list: unknown): Map<string, unknown> | null {
  if (!Array.isArray(list)) return null
  const items = new Map<string, unknown>()
  for (const item of list) {
    const slug = isRecord(item) ? item.slug : undefined
    if (typeof slug !== 'string' || items.has(slug)) return null
    items.set(slug, item)
  }
  return items
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
