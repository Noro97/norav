import type { Locale, Snapshot } from '@norav/content-schema'
import { isRedirectedByServer } from '@norav/content-schema/redirects'
import { postsOf, WRITING_SLUG } from './posts'
import { HOME_SLUG, hrefFor, readPath, SITE_SLUG } from './routing'

/** A page on the not-found page's map: a link, and the pages under it. */
export interface MapNode {
  slug: string
  label: string
  href: string
  children: MapNode[]
}

interface Listed {
  items?: { page?: unknown }[]
}

/**
 * Every page a reader can reach in one language, as a tree from home.
 *
 * A page hangs under its nearest published ancestor: `/work/proof` under
 * `/work`. One with none hangs under the page whose work list names it, as the
 * demos do under Work, and otherwise under home. A post hangs under Writing.
 * Children follow the menu (`order`), then the work lists, then the snapshot.
 * A page is named by the first part of its title, "Proof App" of "Proof App —
 * a Telegram fitness app I built alone": words the page already publishes.
 */
export function siteMap(snapshot: Snapshot, locale: Locale, order: readonly string[], isPreview = false): MapNode | undefined {
  // Not a page whose address vercel.json redirects: the Russian copies of the Lab's pages.
  const pages = snapshot.pages.filter(
    (page) => page.slug !== SITE_SLUG && (page.blocks.length > 0 || isPreview) && !isRedirectedByServer(hrefFor(page.slug, locale)),
  )
  if (!pages.some((page) => page.slug === HOME_SLUG)) return undefined

  const listings = pages.map((page) => ({
    slug: page.slug,
    items: page.blocks
      .filter((block) => block.type === 'work_index')
      .flatMap((block) => ((block.content as Listed).items ?? []).map((item) => String(item.page ?? ''))),
  }))
  const titled = [
    ...pages.map((page) => ({ slug: page.slug, label: labelOf(page, locale) })),
    ...postsOf(snapshot).map((post) => ({ slug: `${WRITING_SLUG}/${post.slug}`, label: post.title })),
  ]
  const slugs = new Set(titled.map((node) => node.slug))

  const ancestorOf = (slug: string) => {
    const segments = slug.split('/')
    for (let length = segments.length - 1; length > 0; length--) {
      const candidate = segments.slice(0, length).join('/')
      if (slugs.has(candidate)) return candidate
    }
    return undefined
  }
  // Neither home, nor the page itself, nor a page under it, which hangs from it already.
  const listers = (slug: string) =>
    listings.filter(
      (listing) =>
        listing.slug !== HOME_SLUG &&
        listing.slug !== slug &&
        !listing.slug.startsWith(`${slug}/`) &&
        listing.items.includes(slug),
    )
  // A page that hangs by a list can't hold another by one, so no list can make a loop.
  const parentOf = (slug: string): string => {
    const ancestor = ancestorOf(slug)
    if (ancestor) return ancestor
    const lister = listers(slug).find((listing) => ancestorOf(listing.slug) || listers(listing.slug).length === 0)
    return lister?.slug ?? HOME_SLUG
  }

  const rank = new Map<string, number>()
  for (const slug of [...order, ...listings.flatMap((listing) => listing.items), ...slugs]) {
    if (!rank.has(slug)) rank.set(slug, rank.size)
  }
  const byRank = (a: { slug: string }, b: { slug: string }) => (rank.get(a.slug) ?? 0) - (rank.get(b.slug) ?? 0)

  const build = (slug: string, label: string): MapNode => ({
    slug,
    label,
    href: hrefFor(slug, locale),
    children: titled
      .filter((node) => node.slug !== HOME_SLUG && parentOf(node.slug) === slug)
      .sort(byRank)
      .map((node) => build(node.slug, node.label)),
  })
  return build(HOME_SLUG, titled.find((node) => node.slug === HOME_SLUG)?.label ?? HOME_SLUG)
}

function labelOf(page: Snapshot['pages'][number], locale: Locale): string {
  const seo = page.seo as Record<string, { title?: string } | undefined>
  const title = seo[locale]?.title ?? seo.en?.title ?? (page.blocks[0]?.content as { title?: unknown } | undefined)?.title
  return typeof title === 'string' && title.trim() ? (title.split(' — ')[0] ?? title).trim() : page.slug
}

/**
 * The page an address nobody published was most likely after: the closest
 * slug by edit distance, when it's close enough to be a typo; otherwise the
 * deepest page the address starts with; otherwise home.
 */
export function nearestPage(root: MapNode, pathname: string): MapNode {
  const wanted = readPath(pathname.toLowerCase()).slug
  const nodes = flatten(root)
  let best = root
  let bestDistance = Infinity
  for (const node of nodes) {
    const distance = editDistance(wanted, node.slug)
    if (distance < bestDistance) {
      best = node
      bestDistance = distance
    }
  }
  if (bestDistance <= Math.max(2, Math.floor(wanted.length / 4))) return best

  const segments = wanted.split('/')
  for (let length = segments.length - 1; length > 0; length--) {
    const prefix = segments.slice(0, length).join('/')
    const ancestor = nodes.find((node) => node.slug === prefix)
    if (ancestor) return ancestor
  }
  return root
}

const flatten = (node: MapNode): MapNode[] => [node, ...node.children.flatMap(flatten)]

function editDistance(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index)
  for (let i = 1; i <= a.length; i++) {
    const row = [i]
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(previous[j]! + 1, row[j - 1]! + 1, previous[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
    previous = row
  }
  return previous[b.length]!
}
