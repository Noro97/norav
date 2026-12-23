import {
  getAtPath,
  isLocalizedField,
  mergeLocale,
  pickLocalized,
  sectionPatch,
  setAtPath,
  type FormField,
  type Locale,
  type SectionPatch,
  type SerializedBlockDefinition,
} from '@norav/content-schema'

import { sameValue, unsavedText, type HeldConflict } from './draft-diff'
import type { DraftEntry } from './local-drafts'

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
  /** Where links land on this section (`/work#case-studies`); empty for none. */
  anchorId?: string
  settings: Record<string, unknown>
  content: Record<Locale, Record<string, unknown>>
  /** Per language, the fields copied from the source and not edited since: saved as needing a translation. */
  copied?: Partial<Record<Locale, string[]>>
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

/**
 * A section's unsaved values in one language, for the preview to draw as they
 * are typed; null while nothing it shows is unsaved. Another language than the
 * source is laid over the source as the site does: a field left empty shows
 * the source text, and an edit to a field that isn't translated shows in both.
 */
export function previewPatch(
  id: string,
  form: FormField[],
  draft: Pick<Draft, 'content' | 'settings'>,
  mark: DirtyMark | undefined,
  locale: Locale,
  sourceLocale: Locale,
): SectionPatch | null {
  if (!mark) return null
  const source = draft.content[sourceLocale] ?? {}
  const typed = mark.locales.includes(locale) || mark.locales.includes(sourceLocale)
  const text = !typed ? null : locale === sourceLocale ? source : mergeLocale(source, draft.content[locale])
  const own = mark.own ? draft.settings : null
  return text || own ? sectionPatch(id, form, text ?? {}, own ?? {}) : null
}

export function isDirty(mark: DirtyMark | undefined): boolean {
  return Boolean(mark && (mark.own || mark.locales.length > 0))
}

export function markDirty(mark: DirtyMark | undefined, part: Locale | 'own'): DirtyMark {
  const current = mark ?? CLEAN
  if (part === 'own') return current.own ? current : { ...current, own: true }
  return current.locales.includes(part) ? current : { ...current, locales: [...current.locales, part] }
}

/** How many edits each part of a draft has had: `own` and each language. */
export type EditCounts = Partial<Record<string, number>>

/** The drafts on a screen and which of them hold unsaved edits, changed together. */
export interface Work<D> {
  drafts: Record<string, D>
  dirty: Record<string, DirtyMark>
  /**
   * Edits per draft and part. A save sends a snapshot; typing that lands
   * while it is in flight bumps these, so the save's answer leaves that
   * typing marked unsaved instead of calling it saved.
   */
  edits?: Record<string, EditCounts>
}

export const emptyWork = <D>(): Work<D> => ({ drafts: {}, dirty: {}, edits: {} })

/** Every edit made on the screen so far: it changes whenever anything is typed. */
export function editRevision(work: Work<unknown>): number {
  let total = 0
  for (const counts of Object.values(work.edits ?? {})) {
    for (const value of Object.values(counts)) total += value ?? 0
  }
  return total
}

/** What one save sends of a draft: the parts marked unsaved, and how many edits each had then. */
export interface SentDraft {
  mark: DirtyMark
  edits: EditCounts
}

export function sentOf(work: Work<unknown>, id: string): SentDraft {
  return { mark: work.dirty[id] ?? CLEAN, edits: { ...work.edits?.[id] } }
}

/**
 * Takes in a fresh read of the screen without losing what is being typed. A
 * draft with unsaved edits is kept as it is — its version too, so a save over
 * someone else's change still meets the conflict check — and every other
 * draft is replaced by the server's. Drafts of rows that are gone are dropped.
 */
export function mergeReloaded<D>(work: Work<D>, fresh: Record<string, D>): Work<D> {
  const drafts: Record<string, D> = {}
  const dirty: Record<string, DirtyMark> = {}
  const edits: Record<string, EditCounts> = {}
  for (const [id, draft] of Object.entries(fresh)) {
    const held = work.drafts[id]
    const mark = work.dirty[id]
    const counts = work.edits?.[id]
    if (counts) edits[id] = counts
    if (held !== undefined && mark && isDirty(mark)) {
      drafts[id] = held
      dirty[id] = mark
    } else {
      drafts[id] = draft
    }
  }
  return { drafts, dirty, edits }
}

/**
 * The conflicts after `mergeReloaded` took `before` to `after`. Text held
 * beside a draft that got the server's newer text is held beside that text
 * from then on, or what changed on the server would read as typed here and
 * push the person's own aside. Conflicts of rows that are gone are dropped.
 */
export function rebaseHeld<D>(
  conflicts: Record<string, HeldConflict<D>>,
  before: Work<D>,
  after: Work<D>,
): Record<string, HeldConflict<D>> {
  return Object.fromEntries(
    Object.entries(conflicts).flatMap(([id, held]): [string, HeldConflict<D>][] => {
      const was = before.drafts[id]
      const now = after.drafts[id]
      if (now === undefined) return []
      if (held.kind !== 'reloaded' || was === undefined || was === now) return [[id, held]]
      return [[id, { ...held, mine: unsavedText(held, was)?.text ?? held.mine, base: now }]]
    }),
  )
}

/** One edit to one draft, marking the part it touched. */
export function editDraft<D>(work: Work<D>, id: string, part: Locale | 'own', update: (draft: D) => D): Work<D> {
  const existing = work.drafts[id]
  if (existing === undefined) return work
  const counts = work.edits?.[id] ?? {}
  return {
    drafts: { ...work.drafts, [id]: update(existing) },
    dirty: { ...work.dirty, [id]: markDirty(work.dirty[id], part) },
    edits: { ...work.edits, [id]: { ...counts, [part]: (counts[part] ?? 0) + 1 } },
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
  return { ...work, drafts: { ...work.drafts, [id]: update(existing) }, dirty: withoutKey(work.dirty, id) }
}

/**
 * A save of `sent` landed. The draft takes what the server settled, and only
 * the parts that save carried and nobody has edited since are clean: typing
 * that arrived while it was in flight stays unsaved for the next one.
 */
export function settleSaved<D>(work: Work<D>, id: string, update: (draft: D) => D, sent: SentDraft): Work<D> {
  const existing = work.drafts[id]
  if (existing === undefined) return work
  const now = work.edits?.[id] ?? {}
  const mark = work.dirty[id] ?? CLEAN
  const untouched = (part: string) => (now[part] ?? 0) === (sent.edits[part] ?? 0)
  const remaining: DirtyMark = {
    own: mark.own && !(sent.mark.own && untouched('own')),
    locales: mark.locales.filter((locale) => !(sent.mark.locales.includes(locale) && untouched(locale))),
  }
  return {
    ...work,
    drafts: { ...work.drafts, [id]: update(existing) },
    dirty: isDirty(remaining) ? { ...work.dirty, [id]: remaining } : withoutKey(work.dirty, id),
  }
}

/**
 * What this device keeps of a section or a row, part by part: the parts not
 * saved yet, and text held beside the form after a reload, until it is brought
 * back or let go. While any is held, every part is kept on the version it was
 * typed over, so restoring them can't slip past the conflict check.
 */
export function keptParts<D extends { version: number; copied?: Partial<Record<Locale, string[]>> }>({
  scope,
  draft,
  mark,
  held,
  locales,
  partOf,
}: {
  scope: readonly string[]
  draft: D
  mark: DirtyMark | undefined
  held: HeldConflict<D> | undefined
  locales: readonly Locale[]
  partOf: (draft: D, part: Locale | 'own') => unknown
}): DraftEntry[] {
  const typed = unsavedText(held, draft)
  const waiting = typed
    ? (['own', ...locales] as const).filter((part) => !sameValue(partOf(typed.text, part), partOf(draft, part)))
    : []
  const { text, version } = typed && waiting.length > 0 ? typed : { text: draft, version: draft.version }
  const unsaved = new Set<Locale | 'own'>([...(mark?.own ? (['own'] as const) : []), ...(mark?.locales ?? []), ...waiting])
  return [...unsaved].map((part) => {
    const copied = part === 'own' ? undefined : text.copied?.[part]
    return { scope: [...scope, part], value: partOf(text, part), version, ...(copied?.length ? { copied } : {}) }
  })
}

/** A draft taken back to what the server holds, its unsaved edits gone. */
export function replaceDraft<D>(work: Work<D>, id: string, draft: D): Work<D> {
  return { ...work, drafts: { ...work.drafts, [id]: draft }, dirty: withoutKey(work.dirty, id) }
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
  copied?: Partial<Record<Locale, string[]>>,
): { locale: Locale; content: unknown; stale?: true }[] {
  const locales = [...(mark?.locales ?? [])].sort((a, b) =>
    a === sourceLocale ? -1 : b === sourceLocale ? 1 : a.localeCompare(b),
  )
  return locales.map((locale) => ({
    locale,
    content: locale === sourceLocale || !form ? content[locale] : pickLocalized(form, content[locale]),
    // Text copied from the source and not yet translated is saved as behind it.
    ...(locale !== sourceLocale && (copied?.[locale]?.length ?? 0) > 0 ? { stale: true as const } : {}),
  }))
}

/**
 * The fields a whole-section copy from the source covers: every top-level
 * field a translator owns. Editing anything under one clears its mark.
 */
export function copiedFields(form: FormField[]): string[] {
  return form.filter((field) => (field.source ?? 'content') === 'content' && isLocalizedField(field)).map((field) => field.field)
}

/** The marks left once `path` is edited: the field itself, anything under it and anything it sits in. */
export function withoutCopied(marks: string[] | undefined, path: string): string[] | undefined {
  if (!marks?.length) return marks
  const left = marks.filter((mark) => mark !== path && !path.startsWith(`${mark}.`) && !mark.startsWith(`${path}.`))
  return left.length === marks.length ? marks : left
}

/** Whether the field at `path` holds text copied from the source and not edited since. */
export function isCopied(marks: readonly string[] | undefined, path: string): boolean {
  return Boolean(marks?.some((mark) => mark === path || path.startsWith(`${mark}.`)))
}

/** A draft with text per language and the marks of what was copied into each: a section or a row. */
export interface Translatable {
  content: Record<Locale, Record<string, unknown>>
  copied?: Partial<Record<Locale, string[]>>
}

/**
 * After a review the text copied into `locale` is what the translator kept,
 * so its next save no longer marks it behind. Nothing becomes unsaved.
 */
export function withCopiedKept<D extends Translatable>(work: Work<D>, id: string, locale: Locale): Work<D> {
  const existing = work.drafts[id]
  if (!existing?.copied?.[locale]?.length) return work
  return { ...work, drafts: { ...work.drafts, [id]: { ...existing, copied: { ...existing.copied, [locale]: [] } } } }
}

/** One field typed in one language. Typing there clears its copied mark: it is translated now. */
export function withFieldEdited<D extends Translatable>(draft: D, locale: Locale, path: string, value: unknown): D {
  const marks = draft.copied?.[locale]
  const left = withoutCopied(marks, path)
  return {
    ...draft,
    content: { ...draft.content, [locale]: setAtPath(draft.content[locale] ?? {}, path, value) },
    copied: left === marks ? draft.copied : { ...draft.copied, [locale]: left },
  }
}

/** The whole source text into another language, every field it covers marked as copied. */
export function withSourceCopied<D extends Translatable>(draft: D, into: Locale, source: Locale, form: FormField[]): D {
  return {
    ...draft,
    content: { ...draft.content, [into]: structuredClone(draft.content[source] ?? {}) },
    copied: { ...draft.copied, [into]: copiedFields(form) },
  }
}

/** One field's source text into another language, marked as copied. */
export function withFieldCopied<D extends Translatable>(draft: D, into: Locale, source: Locale, path: string): D {
  const value = structuredClone(getAtPath(draft.content[source] ?? {}, path))
  return {
    ...draft,
    content: { ...draft.content, [into]: setAtPath(draft.content[into] ?? {}, path, value) },
    copied: { ...draft.copied, [into]: [...(withoutCopied(draft.copied?.[into], path) ?? []), path] },
  }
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
    translations: dirtyTranslations(draft.content, mark, form, sourceLocale, draft.copied),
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

/** A translation marked reviewed on the server: it is ready, and no longer behind the source. */
export function withReviewed(block: EditorBlock, locale: Locale): EditorBlock {
  const existing = block.translations[locale]
  if (!existing) return block
  return { ...block, translations: { ...block.translations, [locale]: { ...existing, status: 'ready' } } }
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
