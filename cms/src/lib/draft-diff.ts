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

/** Text held beside a form: what the person had typed, the saved version it was set beside, and the version it was typed over. */
export interface HeldText<T> {
  mine: T
  base: T
  version: number | string | null
}

/**
 * A save refused for an older version. Refused: the form still holds the
 * person's edits, and `carried` any text held from an earlier refusal that
 * they hadn't brought back yet. Reloaded: the form holds the saved version
 * (`base`), and `mine` what they had typed.
 */
export type HeldConflict<T> = { kind: 'refused'; carried?: HeldText<T> } | ({ kind: 'reloaded' } & HeldText<T>)

/** What a refused save leaves held. A second refusal while text from the first is still on screen keeps that text. */
export function refusal<T>(held: HeldConflict<T> | undefined | null): HeldConflict<T> {
  const carried = heldBeside(held)
  return carried ? { kind: 'refused', carried } : { kind: 'refused' }
}

/** What a reload holds beside the saved version: everything the person typed that isn't saved. */
export function reloaded<T>(
  held: HeldConflict<T> | undefined | null,
  draft: T,
  base: T,
  version: HeldText<T>['version'],
): HeldConflict<T> {
  return { kind: 'reloaded', mine: unsavedText(held, draft)?.text ?? draft, base, version }
}

/**
 * Everything typed while text is held beside the form: what the person changed
 * since the reload (the form against `base`) wins, and the rest of `mine` stays
 * to bring back. With the version it was typed over, so putting it back later
 * still meets the conflict check. Null when nothing is held.
 */
export function unsavedText<T>(
  held: HeldConflict<T> | undefined | null,
  draft: T,
): { text: T; version: HeldText<T>['version'] } | null {
  const beside = heldBeside(held)
  if (!beside) return null
  const text = leafDifferences(draft, beside.base).reduce((mine, change) => setAtPath(mine, change.path, change.mine), beside.mine)
  return { text, version: beside.version }
}

function heldBeside<T>(held: HeldConflict<T> | undefined | null): HeldText<T> | undefined {
  if (held?.kind !== 'reloaded') return held?.carried
  const { mine, base, version } = held
  return { mine, base, version }
}
