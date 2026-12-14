import {
  getAtPath,
  getCollectionDefinition,
  isLinkTarget,
  isResolvedReference,
  mergeLocale,
  parseReference,
  SOURCE_LOCALE,
  type FormField,
  type Locale,
  type ReferenceKind,
  type ResolvedReference,
} from '@norav/content-schema'
import { ROOT_SLUG, SITE_SLUG } from './pages'

/**
 * A Composer card names a page, a post or a collection row by id
 * (`page:<uuid>`), so renaming the page or rewriting the post's title moves
 * the card with it. Publish swaps each id for what the card shows, in the
 * language being published: a title, a line, where it leads and a picture.
 * The site never sees an id, and never has to look anything up.
 *
 * Only what publishes can be pointed at: a draft page, a hidden row or a post
 * whose date hasn't come is a hole in the page, and publish refuses it the way
 * it refuses a deleted image.
 */

export type ReferenceCard = Omit<ResolvedReference, 'ref' | 'kind'>

export interface ReferenceSources {
  pages: readonly { id: string; slug: string; seo: Record<string, unknown> }[]
  posts: readonly {
    id: string
    slug: string
    cover: string
    translations: Record<string, { title: string; excerpt: string } | undefined>
  }[]
  entries: readonly {
    id: string
    collection: string
    slug: string
    data: Record<string, unknown>
    translations: Record<string, Record<string, unknown> | undefined>
  }[]
}

export type ReferenceLookup = (kind: ReferenceKind, id: string) => ReferenceCard | undefined

export interface MissingReference {
  path: string
  kind: ReferenceKind
}

const text = (value: unknown): string => (typeof value === 'string' ? value : '')

/** A page's address on the site, without the language: the site adds that. */
export const pageHref = (slug: string): string => (slug === ROOT_SLUG ? '/' : `/${slug}`)

/**
 * A search title reads "Proof App — a Telegram fitness app I built alone" or "Work — Norayr
 * Avetisyan": the page's name, then what it is or whose it is. A card takes the name.
 */
const pageName = (title: string): string => title.split(' — ')[0]?.trim() || title

function pageCard(page: ReferenceSources['pages'][number], locale: Locale): ReferenceCard {
  const listing = (locale: Locale) => (page.seo[locale] ?? {}) as Record<string, unknown>
  const own = listing(locale)
  const source = listing(SOURCE_LOCALE)
  return {
    title: pageName(text(own.title) || text(source.title)) || page.slug,
    text: text(own.description) || text(source.description),
    href: pageHref(page.slug),
    image: text(own.ogImage) || text(source.ogImage),
  }
}

function postCard(post: ReferenceSources['posts'][number], locale: Locale): ReferenceCard {
  // A post with no translation yet publishes its English, so its card does too.
  const copy = post.translations[locale]?.title ? post.translations[locale] : post.translations[SOURCE_LOCALE]
  return { title: copy?.title ?? post.slug, text: copy?.excerpt ?? '', href: `/writing/${post.slug}`, image: post.cover }
}

function entryCard(entry: ReferenceSources['entries'][number], locale: Locale): ReferenceCard | undefined {
  const definition = getCollectionDefinition(entry.collection)
  if (!definition) return undefined
  const source = entry.translations[SOURCE_LOCALE] ?? {}
  const row = { ...entry.data, ...(locale === SOURCE_LOCALE ? source : mergeLocale(source, entry.translations[locale])) }
  const card = definition.card ?? {}
  const controls = new Map(definition.form.map((field: FormField) => [field.field, field.control]))
  const hrefPaths = typeof card.href === 'string' ? [card.href] : (card.href ?? [])
  let href = ''
  for (const path of hrefPaths) {
    const value = text(getAtPath(row, path)).trim()
    const candidate = value && controls.get(path) === 'page' ? pageHref(value) : value
    // A collection's own link rule may be looser than a card's (a menu row's address isn't
    // checked at all), and a card draws whatever it is given.
    if (!candidate || !isLinkTarget(candidate)) continue
    href = candidate
    break
  }
  return {
    title: text(getAtPath(row, definition.titleField)) || entry.slug,
    text: card.text ? text(getAtPath(row, card.text)) : '',
    href,
    image: card.image ? text(getAtPath(row, card.image)) : '',
  }
}

/** What each published item's card says in one language. */
export function referenceLookup(sources: ReferenceSources, locale: Locale): ReferenceLookup {
  const pages = new Map(sources.pages.filter((page) => page.slug !== SITE_SLUG).map((page) => [page.id, page]))
  const posts = new Map(sources.posts.map((post) => [post.id, post]))
  const entries = new Map(sources.entries.map((entry) => [entry.id, entry]))
  const cards = new Map<string, ReferenceCard | undefined>()
  return (kind, id) => {
    const key = `${kind}:${id}`
    if (!cards.has(key)) {
      const page = kind === 'page' ? pages.get(id) : undefined
      const post = kind === 'post' ? posts.get(id) : undefined
      const entry = kind === 'entry' ? entries.get(id) : undefined
      cards.set(
        key,
        page ? pageCard(page, locale) : post ? postCard(post, locale) : entry ? entryCard(entry, locale) : undefined,
      )
    }
    return cards.get(key)
  }
}

/**
 * Where a block's content keeps references, with `*` for any row of a list:
 * `parts.*.cards.*.ref`. Only these are swapped: a heading that happens to read
 * `page:<id>` stays words.
 */
export function referencePaths(form: readonly FormField[]): Set<string> {
  const paths = new Set<string>()
  const visit = (fields: readonly FormField[], prefix: string) => {
    for (const field of fields) {
      const path = prefix ? `${prefix}.${field.field}` : field.field
      if (field.control === 'reference') paths.add(path)
      else if (field.control === 'repeater') visit(field.fields ?? [], `${path}.*`)
      else if (field.control === 'group') visit(field.fields ?? [], path)
    }
  }
  visit(
    form.filter((field) => (field.source ?? 'content') === 'content'),
    '',
  )
  return paths
}

/**
 * Swaps each stored reference at the given paths for its card. One that
 * names nothing published stays as it was and is reported, so the publish
 * refuses with the path to fix.
 */
export function resolveReferences(
  value: unknown,
  lookup: ReferenceLookup,
  at: ReadonlySet<string>,
): { value: unknown; missing: MissingReference[] } {
  const missing: MissingReference[] = []
  const resolve = (stored: string, path: string, unresolved: unknown): unknown => {
    const reference = parseReference(stored)
    if (!reference) return unresolved
    const card = lookup(reference.kind, reference.id)
    if (!card) {
      missing.push({ path, kind: reference.kind })
      return unresolved
    }
    return { ref: stored, kind: reference.kind, ...card } satisfies ResolvedReference
  }
  const join = (path: string, key: string) => (path ? `${path}.${key}` : key)
  // `pattern` is the path with each row's number as `*`, to match against `at`.
  const walk = (node: unknown, path: string, pattern: string): unknown => {
    if (at.has(pattern)) {
      if (typeof node === 'string') return resolve(node, path, node)
      // Content imported from a publication holds cards already: each is made
      // again from its id, so it says what the item says now.
      if (isResolvedReference(node)) return resolve(node.ref, path, node)
      return node
    }
    if (Array.isArray(node)) return node.map((item, index) => walk(item, join(path, `${index}`), join(pattern, '*')))
    if (node && typeof node === 'object') {
      return Object.fromEntries(
        Object.entries(node as Record<string, unknown>).map(([key, item]) => [key, walk(item, join(path, key), join(pattern, key))]),
      )
    }
    return node
  }
  return { value: walk(value, '', ''), missing }
}

const WHAT: Record<ReferenceKind, string> = {
  page: 'a page that is not published',
  post: 'a post that is not published yet',
  entry: 'a collection row that is hidden or gone',
}

/** What a publish says about a reference it could not resolve. */
export const missingReferenceMessage = (kind: ReferenceKind): string =>
  `Points at ${WHAT[kind]}. Choose another, or publish it first.`
