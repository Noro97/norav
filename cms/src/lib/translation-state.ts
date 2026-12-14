import {
  getBlockDefinition,
  getCollectionDefinition,
  PROFILE_FORM,
  type FormField,
} from '@norav/content-schema'
import { fieldLabel } from './draft-diff'
import { paragraphsOf } from './plain-text'
import { sourceChanges, type SourceChange } from './translation-drift'
import { copyOf, seoCopy, untranslatedFields, wordedFields } from './translation-warnings'

/**
 * What the Translations screen and side-by-side editing know about one
 * translation: whether it is missing, behind English or ready, and what
 * English changed since it was last reviewed.
 *
 * A unit is the thing a translation belongs to: a section (`block`), a
 * collection row (`entry`), a post, a page's search listing (`seo`, keyed by
 * the page's id) or a setting (keyed by its key; the profile is the one with
 * a translation).
 */

export type UnitType = 'block' | 'entry' | 'post' | 'seo' | 'setting'
export const UNIT_TYPES: readonly UnitType[] = ['block', 'entry', 'post', 'seo', 'setting']

export interface UnitRef {
  type: UnitType
  id: string
}

/** Missing: the site shows English. Stale: English moved on since the translation was reviewed. */
export type CellState = 'missing' | 'stale' | 'ready'

/** The settings a translator works on, with the form that says which of their fields are words. */
export const TRANSLATED_SETTINGS: Readonly<Record<string, FormField[]>> = { profile: PROFILE_FORM }

/** The status a section's or a row's translation keeps on itself, or a review keeps for the rest. */
export type StoredStatus = 'draft' | 'ready' | 'stale'

export interface PostCopy {
  title?: string
  excerpt?: string
  bodyHtml?: string
  seo?: { title?: string; description?: string }
}

/** A post's words, the part a translator owns: its slug, date, cover and tags are the same in every language. */
export function postCopy(copy: PostCopy | null | undefined): PostCopy {
  return {
    title: copy?.title ?? '',
    excerpt: copy?.excerpt ?? '',
    bodyHtml: copy?.bodyHtml ?? '',
    seo: { title: copy?.seo?.title ?? '', description: copy?.seo?.description ?? '' },
  }
}

/**
 * The words of a unit's source document. `kind` is a section's block type, a
 * row's collection or a setting's key; a post and a listing need none.
 */
export function unitCopy(type: UnitType, kind: string, document: unknown): unknown {
  switch (type) {
    case 'block': {
      const form = getBlockDefinition(kind)?.form
      return form ? copyOf(form, document) : {}
    }
    case 'entry': {
      const form = getCollectionDefinition(kind)?.form
      return form ? copyOf(form, document) : {}
    }
    case 'setting': {
      const form = TRANSLATED_SETTINGS[kind]
      return form ? copyOf(form, document) : {}
    }
    case 'post':
      return postCopy(document as PostCopy | undefined)
    case 'seo':
      return seoCopy(document as Record<string, unknown> | undefined)
  }
}

/** A post's and a listing's words, named as their editors name them. */
const FIXED_LABELS: Partial<Record<UnitType, Record<string, string>>> = {
  post: { title: 'Title', excerpt: 'Excerpt', bodyHtml: 'Body', 'seo.title': 'Search title', 'seo.description': 'Search description' },
  seo: { title: 'Title', description: 'Description', ogImageAlt: 'What the image shows' },
}

/** A changed place's name in its editor: "Items 2 › Label" for a path like `items.1.label`. */
export function changeLabel(type: UnitType, kind: string, path: string): string {
  const fixed = FIXED_LABELS[type]
  if (fixed) return fixed[path] ?? path
  const form =
    type === 'block'
      ? getBlockDefinition(kind)?.form
      : type === 'entry'
        ? getCollectionDefinition(kind)?.form
        : TRANSLATED_SETTINGS[kind]
  return form ? fieldLabel(form, path) : path
}

/** A change as the editor lists it: named by its label, a post's body as its words rather than its HTML. */
function shownChange(type: UnitType, kind: string, change: SourceChange): SourceChange {
  const label = changeLabel(type, kind, change.path)
  if (type !== 'post' || change.path !== 'bodyHtml') return { ...change, label }
  return { ...change, label, before: paragraphsOf(change.before), after: paragraphsOf(change.after) }
}

export interface CellInput {
  type: UnitType
  kind: string
  /** The source language's document. */
  source: unknown
  /** The translation's document, or undefined where there is none. */
  translation: unknown
  status: StoredStatus | null
  /** The English the translation was last reviewed against, or, with none, English as the site has it. */
  base: unknown
  /** Where `base` came from. */
  since: 'review' | 'live' | null
  reviewedAt: string | null
}

export interface TranslationCell {
  state: CellState
  /** The fields with words in English. */
  fields: number
  /** Of those, the ones the translation leaves empty. */
  untranslated: number
  /** What English changed since the base, the first few: an inserted row moves every row after it. */
  changes: SourceChange[]
  changeCount: number
  since: 'review' | 'live' | null
  reviewedAt: string | null
}

export const SHOWN_CHANGES = 6

/** The state a cell shows: nothing translated is missing; else behind English is stale; a gap is missing. */
export function cellState(input: { status: StoredStatus | null; fields: number; untranslated: number }): CellState {
  if (input.fields > 0 && input.untranslated >= input.fields) return 'missing'
  if (input.status === 'stale') return 'stale'
  return input.untranslated > 0 ? 'missing' : 'ready'
}

/**
 * One cell: the state and, for a stale translation, what English changed. A
 * translation with no row is missing whatever its status.
 */
export function describeCell(input: CellInput): TranslationCell {
  const copy = unitCopy(input.type, input.kind, input.source)
  const fields = wordedFields(copy)
  const untranslated = input.translation === undefined ? fields : untranslatedFields(copy, input.translation)
  const state = input.translation === undefined && fields > 0 ? 'missing' : cellState({ status: input.status, fields, untranslated })
  const changes = state === 'stale' && input.base !== undefined && input.base !== null ? sourceChanges(copy, input.base) : []
  return {
    state,
    fields,
    untranslated,
    changes: changes.slice(0, SHOWN_CHANGES).map((change) => shownChange(input.type, input.kind, change)),
    changeCount: changes.length,
    since: state === 'stale' ? input.since : null,
    reviewedAt: input.reviewedAt,
  }
}

/** Whether a save moved the words of a source document, which is what puts its translations behind. */
export function copyChanged(type: UnitType, kind: string, before: unknown, after: unknown): boolean {
  return JSON.stringify(unitCopy(type, kind, before)) !== JSON.stringify(unitCopy(type, kind, after))
}

/** The key `translation-drift.ts` gives a unit in a publication, to find it in the live one. */
export function driftKey(unit: UnitRef, context: { collection?: string; slug?: string }): string {
  switch (unit.type) {
    case 'block':
      return `block:${unit.id}`
    case 'entry':
      return `entry:${context.collection ?? ''}:${unit.id}`
    case 'post':
      return `entry:posts:${unit.id}`
    case 'seo':
      return `seo:${context.slug ?? ''}`
    case 'setting':
      return `setting:${unit.id}`
  }
}
