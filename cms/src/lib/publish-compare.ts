import { LOCALES, SOURCE_LOCALE, type Locale, type Snapshot, type SnapshotBlock } from '@norav/content-schema'
import { diffPublications, type PublishChange } from './publish-diff'
import { pageLabel } from './publish-pages'

/**
 * Two versions side by side, field by field: grouped by page, then section,
 * as an editor finds them in the admin, with the text before and after.
 *
 * Sections and rows are matched by id, not position, so a section moved up a
 * page reads as the page's order changing, not as every section after it
 * changing. A Russian field that only follows the English, because it was
 * never translated, isn't listed twice.
 */

export interface FieldChange {
  /** `title`, `figures.0.caption`, `settings.layout`. */
  path: string
  /** Null for something every language shares. */
  locale: Locale | null
  before: string | null
  after: string | null
}

export type ChangeKind = 'added' | 'removed' | 'changed'

export interface SectionChange {
  /** The section's or row's id, or a setting's key. */
  id: string
  /** `case_study #proof`, `proof-app`, `profile`. */
  label: string
  kind: ChangeKind
  fields: FieldChange[]
}

export interface GroupChange {
  /** `/work`, `Settings`, `Collection: lab`, `Posts`. */
  label: string
  kind: ChangeKind
  /** The page's own fields: its search listing and the order of its sections. */
  fields: FieldChange[]
  sections: SectionChange[]
}

/** Enough to read a paragraph; a longer value is cut. */
const SHOWN = 2000

function shown(value: unknown): string | null {
  if (value === undefined || value === null) return null
  if (value === '') return '(empty)'
  const text = typeof value === 'string' ? value : JSON.stringify(value)
  return text.length > SHOWN ? `${text.slice(0, SHOWN)}…` : text
}

const docOf = (payload: unknown, locale: Locale): Snapshot | undefined =>
  (payload as { locales?: Record<string, Snapshot> } | null | undefined)?.locales?.[locale]

const blockLabel = (block: Pick<SnapshotBlock, 'type' | 'anchorId'>) =>
  block.anchorId ? `${block.type} #${block.anchorId}` : block.type

/**
 * The changes in one value per language. A translation's change that is the
 * source's change too, because it falls back to the source there, is the
 * source's, and listed once.
 */
function fieldChanges(
  read: (locale: Locale) => readonly [unknown, unknown],
  localized: boolean,
  prefix = '',
): FieldChange[] {
  const changes = (locale: Locale): PublishChange[] => {
    const [before, after] = read(locale)
    return diffPublications(before, after)
  }
  const source = changes(SOURCE_LOCALE)
  const lines = source.map((change) => line(change, localized ? SOURCE_LOCALE : null, prefix))
  if (!localized) return lines
  const sourceAt = new Map(source.map((change) => [change.path, change]))
  for (const locale of LOCALES) {
    if (locale === SOURCE_LOCALE) continue
    for (const change of changes(locale)) {
      const same = sourceAt.get(change.path)
      if (same && Object.is(same.before, change.before) && Object.is(same.after, change.after)) continue
      lines.push(line(change, locale, prefix))
    }
  }
  return lines
}

function line(change: PublishChange, locale: Locale | null, prefix: string): FieldChange {
  const path = [prefix, change.path].filter(Boolean).join('.') || '(all of it)'
  return { path, locale, before: shown(change.before), after: shown(change.after) }
}

const kindOf = (before: unknown, after: unknown): ChangeKind =>
  before === undefined ? 'added' : after === undefined ? 'removed' : 'changed'

export function comparePublications(before: unknown, after: unknown): GroupChange[] {
  const docs = (payload: unknown) => Object.fromEntries(LOCALES.map((locale) => [locale, docOf(payload, locale)])) as Record<Locale, Snapshot | undefined>
  const from = docs(before)
  const to = docs(after)
  return [...comparePages(from, to), ...compareSettings(from, to), ...compareCollections(from, to)]
}

type Docs = Record<Locale, Snapshot | undefined>

function comparePages(from: Docs, to: Docs): GroupChange[] {
  const slugs = [...new Set([...(from.en?.pages ?? []), ...(to.en?.pages ?? [])].map((page) => page.slug))]
  return slugs.flatMap((slug): GroupChange[] => {
    const page = (docs: Docs, locale: Locale) => docs[locale]?.pages.find((candidate) => candidate.slug === slug)
    const was = page(from, SOURCE_LOCALE)
    const now = page(to, SOURCE_LOCALE)

    const fields = fieldChanges((locale) => [page(from, locale)?.seo, page(to, locale)?.seo], false, 'seo')
    const order = (doc: typeof was) => doc?.blocks.map(blockLabel).join(', ')
    const wasIds = was?.blocks.map((block) => block.id).join()
    const nowIds = now?.blocks.map((block) => block.id).join()
    if (was && now && wasIds !== nowIds) {
      fields.push({ path: 'order of sections', locale: null, before: shown(order(was)), after: shown(order(now)) })
    }

    const ids = [...new Set([...(was?.blocks ?? []), ...(now?.blocks ?? [])].map((block) => block.id))]
    const sections = ids.flatMap((id): SectionChange[] => {
      const block = (docs: Docs, locale: Locale) => page(docs, locale)?.blocks.find((candidate) => candidate.id === id)
      const a = block(from, SOURCE_LOCALE)
      const b = block(to, SOURCE_LOCALE)
      const changes = [
        ...fieldChanges((locale) => [block(from, locale)?.content, block(to, locale)?.content], true),
        ...fieldChanges(() => [a?.settings, b?.settings], false, 'settings'),
        ...(a && b && a.anchorId !== b.anchorId
          ? [{ path: 'anchor', locale: null, before: shown(a.anchorId), after: shown(b.anchorId) }]
          : []),
      ]
      if (changes.length === 0) return []
      return [{ id, label: blockLabel((b ?? a)!), kind: kindOf(a, b), fields: changes }]
    })

    if (fields.length === 0 && sections.length === 0) return []
    return [{ label: pageLabel(slug), kind: kindOf(was, now), fields, sections }]
  })
}

function compareSettings(from: Docs, to: Docs): GroupChange[] {
  const keys = [...new Set([...Object.keys(from.en?.settings ?? {}), ...Object.keys(to.en?.settings ?? {})])]
  const sections = keys.flatMap((key): SectionChange[] => {
    const a = from.en?.settings[key]
    const b = to.en?.settings[key]
    // The theme's colours are worked out from its choices: a change shows there.
    const strip = (value: unknown) =>
      key === 'theme' && value && typeof value === 'object' ? { ...(value as object), tokens: undefined } : value
    const fields = fieldChanges(() => [strip(a), strip(b)], false)
    return fields.length > 0 ? [{ id: key, label: key, kind: kindOf(a, b), fields }] : []
  })
  return sections.length > 0 ? [{ label: 'Settings', kind: 'changed', fields: [], sections }] : []
}

function compareCollections(from: Docs, to: Docs): GroupChange[] {
  const names = [...new Set([...Object.keys(from.en?.collections ?? {}), ...Object.keys(to.en?.collections ?? {})])]
  return names.flatMap((name): GroupChange[] => {
    const rows = (docs: Docs, locale: Locale) => docs[locale]?.collections[name]
    const ids = [...new Set([...(rows(from, SOURCE_LOCALE) ?? []), ...(rows(to, SOURCE_LOCALE) ?? [])].map((row) => row.id))]
    const fields: FieldChange[] = []
    const order = (docs: Docs) => rows(docs, SOURCE_LOCALE)?.map((row) => row.slug || row.id).join(', ')
    const wasIds = rows(from, SOURCE_LOCALE)?.map((row) => row.id).join()
    const nowIds = rows(to, SOURCE_LOCALE)?.map((row) => row.id).join()
    if (wasIds && nowIds && wasIds !== nowIds) {
      fields.push({ path: 'order of rows', locale: null, before: shown(order(from)), after: shown(order(to)) })
    }
    const sections = ids.flatMap((id): SectionChange[] => {
      const row = (docs: Docs, locale: Locale) => rows(docs, locale)?.find((candidate) => candidate.id === id)
      const a = row(from, SOURCE_LOCALE)
      const b = row(to, SOURCE_LOCALE)
      const changes = fieldChanges((locale) => [row(from, locale)?.data, row(to, locale)?.data], true)
      if (a && b && a.slug !== b.slug) changes.unshift({ path: 'slug', locale: null, before: a.slug, after: b.slug })
      if (changes.length === 0) return []
      return [{ id, label: (b ?? a)!.slug || id, kind: kindOf(a, b), fields: changes }]
    })
    if (fields.length === 0 && sections.length === 0) return []
    const label = name === 'posts' ? 'Posts' : `Collection: ${name}`
    return [{ label, kind: kindOf(rows(from, SOURCE_LOCALE), rows(to, SOURCE_LOCALE)), fields, sections }]
  })
}
