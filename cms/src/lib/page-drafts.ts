import {
  mergeLocale,
  pickLocalized,
  type FormField,
  type Locale,
  type SerializedBlockDefinition,
} from '@norav/content-schema'

export { toFormErrors } from './form-errors'

/** A section as `GET /api/admin/pages/<slug>` returns it. */
export interface EditorBlock {
  id: string
  type: string
  anchor_id: string | null
  is_visible: boolean
  settings: Record<string, unknown>
  version: number
  translations: Record<string, { content: Record<string, unknown>; status: string }>
}

/** What the form holds for one section, in every language. */
export interface Draft {
  version: number
  isVisible: boolean
  /** Where links land on this section (`/work#demos`); empty for none. */
  anchorId?: string
  settings: Record<string, unknown>
  content: Record<Locale, Record<string, unknown>>
}

export function buildDrafts(
  blocks: EditorBlock[],
  definitionsByType: Map<string, SerializedBlockDefinition>,
  locales: readonly Locale[],
  sourceLocale: Locale,
): Record<string, Draft> {
  const drafts: Record<string, Draft> = {}

  for (const block of blocks) {
    const definition = definitionsByType.get(block.type)
    const fallback = (definition?.defaults.content ?? {}) as Record<string, unknown>
    const source = block.translations[sourceLocale]?.content ?? fallback
    const content = {} as Record<Locale, Record<string, unknown>>

    for (const locale of locales) {
      // The editor works on the resolved document — the translation overlaid on
      // its source — so inherited values are visible (read-only) instead of
      // showing as blanks. `pickLocalized` strips them again on save.
      content[locale] =
        locale === sourceLocale
          ? source
          : (mergeLocale(source, block.translations[locale]?.content) as Record<string, unknown>)
    }

    drafts[block.id] = {
      version: block.version,
      isVisible: block.is_visible,
      anchorId: block.anchor_id ?? '',
      settings: { ...(definition?.defaults.settings as object), ...block.settings },
      content,
    }
  }

  return drafts
}

/**
 * What in a draft differs from what was read: its own fields (visibility,
 * settings, a row's slug and data), and each language's text on its own. Save
 * sends every part that is marked, not only the language on screen.
 */
export interface DirtyMark {
  own: boolean
  locales: Locale[]
}

export const CLEAN: DirtyMark = { own: false, locales: [] }

export function isDirty(mark: DirtyMark | undefined): boolean {
  return Boolean(mark && (mark.own || mark.locales.length > 0))
}

export function markDirty(mark: DirtyMark | undefined, part: Locale | 'own'): DirtyMark {
  const current = mark ?? CLEAN
  if (part === 'own') return current.own ? current : { ...current, own: true }
  return current.locales.includes(part) ? current : { ...current, locales: [...current.locales, part] }
}

/** The drafts on a screen and which of them hold unsaved edits, changed together. */
export interface Work<D> {
  drafts: Record<string, D>
  dirty: Record<string, DirtyMark>
}

export const emptyWork = <D>(): Work<D> => ({ drafts: {}, dirty: {} })

/**
 * Takes in a fresh read of the screen without losing what is being typed. A
 * draft with unsaved edits is kept as it is — its version too, so a save over
 * someone else's change still meets the conflict check — and every other
 * draft is replaced by the server's. Drafts of rows that are gone are dropped.
 */
export function mergeReloaded<D>(work: Work<D>, fresh: Record<string, D>): Work<D> {
  const drafts: Record<string, D> = {}
  const dirty: Record<string, DirtyMark> = {}
  for (const [id, draft] of Object.entries(fresh)) {
    const held = work.drafts[id]
    const mark = work.dirty[id]
    if (held !== undefined && mark && isDirty(mark)) {
      drafts[id] = held
      dirty[id] = mark
    } else {
      drafts[id] = draft
    }
  }
  return { drafts, dirty }
}

/** One edit to one draft, marking the part it touched. */
export function editDraft<D>(work: Work<D>, id: string, part: Locale | 'own', update: (draft: D) => D): Work<D> {
  const existing = work.drafts[id]
  if (existing === undefined) return work
  return {
    drafts: { ...work.drafts, [id]: update(existing) },
    dirty: { ...work.dirty, [id]: markDirty(work.dirty[id], part) },
  }
}

/** The record without one key, for state keyed by row id. */
export function withoutKey<T>(record: Record<string, T>, key: string): Record<string, T> {
  return Object.fromEntries(Object.entries(record).filter(([name]) => name !== key))
}

/** A save landed: the draft takes what the server settled and is clean again. */
export function markSaved<D>(work: Work<D>, id: string, update: (draft: D) => D): Work<D> {
  const existing = work.drafts[id]
  if (existing === undefined) return work
  return { drafts: { ...work.drafts, [id]: update(existing) }, dirty: withoutKey(work.dirty, id) }
}

/** A draft taken back to what the server holds, its unsaved edits gone. */
export function replaceDraft<D>(work: Work<D>, id: string, draft: D): Work<D> {
  return { drafts: { ...work.drafts, [id]: draft }, dirty: withoutKey(work.dirty, id) }
}

/**
 * The translations one save sends: every language marked dirty, the source
 * first. A translation stores only what a translator owns — numbers, URLs and
 * product names stay on the source, so changing one there updates every
 * language instead of leaving copies behind to drift.
 */
export function dirtyTranslations(
  content: Record<Locale, Record<string, unknown>>,
  mark: DirtyMark | undefined,
  form: FormField[] | undefined,
  sourceLocale: Locale,
): { locale: Locale; content: unknown }[] {
  const locales = [...(mark?.locales ?? [])].sort((a, b) =>
    a === sourceLocale ? -1 : b === sourceLocale ? 1 : a.localeCompare(b),
  )
  return locales.map((locale) => ({
    locale,
    content: locale === sourceLocale || !form ? content[locale] : pickLocalized(form, content[locale]),
  }))
}

/**
 * The body of a section's save: its own fields and every dirty language. The
 * anchor goes only when it changed from `storedAnchor`, so a save never
 * re-checks an anchor nobody touched.
 */
export function blockPatch(
  draft: Draft,
  mark: DirtyMark | undefined,
  form: FormField[] | undefined,
  sourceLocale: Locale,
  storedAnchor?: string | null,
) {
  const anchor = (draft.anchorId ?? '').trim()
  const anchorChanged = draft.anchorId !== undefined && anchor !== (storedAnchor ?? '')
  return {
    version: draft.version,
    isVisible: draft.isVisible,
    settings: draft.settings,
    ...(anchorChanged ? { anchorId: anchor || null } : {}),
    translations: dirtyTranslations(draft.content, mark, form, sourceLocale),
  }
}

export const ANCHOR_ID = /^[\w-]+$/

/**
 * What is wrong with a section's anchor, before the server is asked: its
 * shape, and whether another section on the page already has it.
 */
export function anchorProblem(anchor: string, others: readonly (string | null | undefined)[]): string | null {
  const name = anchor.trim()
  if (!name) return null
  if (name.length > 64) return 'Keep it to 64 characters.'
  if (!ANCHOR_ID.test(name)) return 'Letters, digits, hyphens and underscores only, such as case-studies.'
  if (others.some((other) => other?.trim() === name)) return `Another section on this page is anchored at #${name}. Choose another name.`
  return null
}

/**
 * The section as the server now holds it after a save: the languages sent,
 * with their new statuses, so the stale marks and "no text yet" notes are
 * right without reading the page again.
 */
export function withSavedTranslations(
  block: EditorBlock,
  version: number,
  saved: { locale: Locale; content: unknown }[],
  statuses: Record<string, string> | undefined,
): EditorBlock {
  const translations = { ...block.translations }
  for (const { locale, content } of saved) {
    translations[locale] = { content: content as Record<string, unknown>, status: 'ready' }
  }
  for (const [locale, status] of Object.entries(statuses ?? {})) {
    const existing = translations[locale]
    if (existing) translations[locale] = { ...existing, status }
  }
  return { ...block, version, translations }
}

/** "EN and RU", for the line that says what a save sent. */
export const languageList = (locales: readonly string[]): string =>
  locales.map((code) => code.toUpperCase()).join(' and ')

/** The section to select when one goes: the next, else the one before. */
export function neighbourOf(ids: string[], id: string): string {
  const index = ids.indexOf(id)
  if (index === -1) return ids[0] ?? ''
  return ids[index + 1] ?? ids[index - 1] ?? ''
}
