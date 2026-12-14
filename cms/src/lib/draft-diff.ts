import { setAtPath, type FormField } from '@norav/content-schema'

/**
 * What a person typed against what the server now holds, field by field, so
 * after a version conflict their text can be shown next to the saved one and
 * brought back a field at a time.
 */
export interface Difference {
  path: string
  mine: unknown
  theirs: unknown
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** Nothing typed: an empty or missing field, an empty list, or a group holding only such. */
function isBlank(value: unknown): boolean {
  if (value === '' || value === undefined || value === null) return true
  if (Array.isArray(value)) return value.length === 0
  return isRecord(value) && Object.values(value).every(isBlank)
}

export function sameValue(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((item, i) => sameValue(item, b[i]))
  if (isRecord(a) && isRecord(b)) {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)])
    return [...keys].every((key) => sameValue(a[key], b[key]))
  }
  // An empty field and a missing one say the same thing in a form.
  return isBlank(a) && isBlank(b)
}

/**
 * The leaves that differ. Objects are compared key by key and lists of the
 * same length item by item; a list that grew or shrank is one difference,
 * because its items no longer line up.
 */
export function leafDifferences(mine: unknown, theirs: unknown, prefix = ''): Difference[] {
  if (sameValue(mine, theirs)) return []
  const join = (key: string | number) => (prefix ? `${prefix}.${key}` : String(key))

  if (isRecord(mine) && isRecord(theirs)) {
    const keys = new Set([...Object.keys(mine), ...Object.keys(theirs)])
    return [...keys].flatMap((key) => leafDifferences(mine[key], theirs[key], join(key)))
  }
  if (Array.isArray(mine) && Array.isArray(theirs) && mine.length === theirs.length) {
    return mine.flatMap((item, index) => leafDifferences(item, theirs[index], join(index)))
  }
  return [{ path: prefix, mine, theirs }]
}

/** "Items 3 › Title" for `items.2.title`, read from the form; the path itself if the form doesn't say. */
export function fieldLabel(fields: FormField[], path: string): string {
  const labels: string[] = []
  let rest = path
  let scope: FormField[] | undefined = fields

  while (rest && scope) {
    const current: string = rest
    const field: FormField | undefined = scope.find(
      (candidate) => current === candidate.field || current.startsWith(`${candidate.field}.`),
    )
    if (!field) return labels.length ? [...labels, current].join(' › ') : path
    rest = current.slice(field.field.length + 1)
    if (field.control === 'repeater') {
      const [index, ...after] = rest.split('.')
      labels.push(index && /^\d+$/.test(index) ? `${field.label} ${Number(index) + 1}` : field.label)
      rest = /^\d+$/.test(index ?? '') ? after.join('.') : rest
    } else {
      labels.push(field.label)
    }
    scope = field.fields
  }
  return labels.join(' › ') || path
}

/** A value as a person reads it in the list. */
export function displayValue(value: unknown): string {
  if (value === undefined || value === null || value === '') return '(empty)'
  if (typeof value === 'string') return value
  if (typeof value === 'boolean') return value ? 'On' : 'Off'
  return JSON.stringify(value, null, 2)
}

/**
 * The languages, other than the one on screen, where what the person had typed
 * still differs from the saved text: closing the panel there would lose it.
 */
export function otherLocalesWithDifferences(
  mine: Record<string, Record<string, unknown>>,
  theirs: Record<string, Record<string, unknown>>,
  current: string,
): string[] {
  return Object.keys(mine).filter(
    (locale) => locale !== current && leafDifferences(mine[locale] ?? {}, theirs[locale] ?? {}).length > 0,
  )
}

/**
 * A save refused for an older version. Refused: the form still holds the
 * person's edits, and `carried` any text held from an earlier refusal that
 * they hadn't brought back yet. Reloaded: the form holds the saved version
 * (`base`), and `mine` what they had typed.
 */
export type HeldConflict<T> = { kind: 'refused'; carried?: T } | { kind: 'reloaded'; mine: T; base: T }

/**
 * What a refused save leaves held. A second refusal while text from the first
 * is still on screen keeps that text: what the person changed since the reload
 * (the form against `base`) wins, and the rest of `mine` stays to bring back.
 */
export function refusal<T>(held: HeldConflict<T> | undefined | null, draft: T): HeldConflict<T> {
  if (held?.kind !== 'reloaded') return { kind: 'refused' }
  const carried = leafDifferences(draft, held.base).reduce((mine, change) => setAtPath(mine, change.path, change.mine), held.mine)
  return { kind: 'refused', carried }
}

/** What a reload holds beside the saved version: text carried from an earlier refusal, else the form as it was. */
export function reloaded<T>(held: HeldConflict<T> | undefined | null, draft: T, base: T): HeldConflict<T> {
  const mine = held?.kind === 'refused' && held.carried !== undefined ? held.carried : draft
  return { kind: 'reloaded', mine, base }
}
