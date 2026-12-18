import {
  conditionHolds,
  getAtPath,
  inLocale,
  isHttpsAddress,
  isResolvedReference,
  parseReference,
  parseRichText,
  SITE_PATH,
  type FormField,
  type ReferenceKind,
} from '@norav/content-schema'
import { pagePath } from './pages'
import { resolveTarget, tidyAddress, type AddressBook } from './redirects'
import { missingReferenceMessage } from './reference-fields'

/**
 * Every link content holds, read from the form that edits it, and whether each
 * still leads somewhere. Nothing here reads the database.
 */

export type LinkSource = 'content' | 'settings' | 'data'

export interface ContentLink {
  /** The field's path, as the form's ids and a reveal name it. */
  field: string
  source: LinkSource
  kind: 'address' | 'slug' | ReferenceKind
  /** The address, the page's slug, or the id a reference names. */
  value: string
}

/** A plain field that holds an address, by the name the site resolves it by. `external` is a menu item's. */
const ADDRESS_FIELD = /(?:^|\.)(?:external|\w*href)$/i

const filled = (value: unknown): value is string => typeof value === 'string' && value.trim() !== ''

/** The links one section or row holds, in its content, its settings and its shared data. */
export function linksIn(form: readonly FormField[], values: Partial<Record<LinkSource, unknown>>): ContentLink[] {
  const isHidden = (field: FormField, row: unknown): boolean => {
    if (!field.when) return false
    const within = field.when.source ? values[field.when.source] : row
    return !conditionHolds(field.when, getAtPath(within, field.when.field))
  }

  const linksOf = (field: FormField, value: unknown, path: string, source: LinkSource): ContentLink[] => {
    const address = (found: string): ContentLink => ({ field: path, source, kind: 'address', value: found })
    switch (field.control) {
      case 'repeater':
        if (!Array.isArray(value)) return []
        return value.flatMap((row, index) => walk(field.fields ?? [], row, `${path}.${index}`, source))
      case 'group':
        return walk(field.fields ?? [], value, path, source)
      case 'link': {
        const href = getAtPath(value, 'href')
        return filled(href) ? [address(href)] : []
      }
      case 'richText':
        return filled(value) ? parseRichText(value).hrefs.filter(filled).map(address) : []
      case 'page':
        return filled(value) ? [{ field: path, source, kind: 'slug', value }] : []
      case 'reference': {
        const stored = isResolvedReference(value) ? value.ref : value
        const reference = filled(stored) ? parseReference(stored) : null
        return reference ? [{ field: path, source, kind: reference.kind, value: reference.id }] : []
      }
      default:
        return ADDRESS_FIELD.test(field.field) && filled(value) ? [address(value)] : []
    }
  }

  const walk = (fields: readonly FormField[], row: unknown, prefix: string, inherited?: LinkSource): ContentLink[] =>
    fields.flatMap((field) => {
      const source = field.source ?? inherited ?? 'content'
      const within = inherited ? row : values[source]
      if (isHidden(field, within)) return []
      const path = prefix ? `${prefix}.${field.field}` : field.field
      return linksOf(field, getAtPath(within, field.field), path, source)
    })

  return walk(form, undefined, '')
}

const ANCHOR_TAG = /<a\s[^<>]*>/gi
const HREF = /\shref=(?:"([^"]*)"|'([^']*)')/i

/** The addresses a post's body links to. */
export function linksInHtml(html: string): string[] {
  return (html.match(ANCHOR_TAG) ?? [])
    .map((tag) => {
      const href = HREF.exec(tag)
      return (href?.[1] ?? href?.[2] ?? '').replace(/&amp;/g, '&')
    })
    .filter(filled)
}

/** What there is on the site to link to. */
export interface LinkTargets {
  book: AddressBook
  /** The section anchors on each page's path that readers see. */
  anchors: ReadonlyMap<string, ReadonlySet<string>>
  /** What a card can name: the ids that publish. */
  published: Record<ReferenceKind, ReadonlySet<string>>
}

const RUSSIAN_PREFIX = new RegExp(`^${inLocale('/', 'ru')}(?=/|$)`)
const NAMES_A_FILE = /\.[a-z0-9]+$/i

function anchorProblem(anchor: string, path: string | null, anchors: LinkTargets['anchors']): string | null {
  if (path !== null) return anchors.get(path)?.has(anchor) ? null : `${path} has no section called #${anchor}.`
  const isSomewhere = [...anchors.values()].some((names) => names.has(anchor))
  return isSomewhere ? null : `No page has a section called #${anchor}.`
}

/**
 * Why an address leads nowhere, or null. Only this site's pages, posts,
 * anchors and redirects are checked: another site, a mail address and a file
 * are taken as written. A redirect's old address still gets the reader there.
 */
export function addressProblem(value: string, { book, anchors }: LinkTargets): string | null {
  const [address = '', anchor = ''] = value.trim().split('#', 2)
  if (!address) return anchor ? anchorProblem(anchor, null, anchors) : null

  const tidy = tidyAddress(address.split('?')[0]!)
  if (isHttpsAddress(tidy) || !SITE_PATH.test(tidy) || NAMES_A_FILE.test(tidy)) return null
  // Content may name the Russian address outright; the page behind it is the same.
  const path = tidy.replace(RUSSIAN_PREFIX, '') || '/'
  const redirectsTo = book.redirects.get(path)
  const isOwnPage = book.pages.has(path) || book.posts.has(path)
  const target = resolveTarget(redirectsTo !== undefined && !isOwnPage ? redirectsTo : path, book)
  if ('problem' in target) return target.problem
  return anchor && target.kind === 'page' ? anchorProblem(anchor, target.path, anchors) : null
}

export function linkProblem(link: ContentLink, targets: LinkTargets): string | null {
  if (link.kind === 'address') return addressProblem(link.value, targets)
  if (link.kind !== 'slug') {
    return targets.published[link.kind].has(link.value) ? null : missingReferenceMessage(link.kind)
  }
  const path = pagePath(link.value)
  const page = targets.book.pages.get(path)
  if (!page) return `There is no page at ${path}.`
  if (!page.published) return `${path} is not published.`
  return page.empty ? `${path} has no sections, so the site shows nothing there.` : null
}
