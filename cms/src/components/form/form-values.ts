import {
  conditionHolds,
  getAtPath,
  isResolvedReference,
  richTextToPlain,
  type FormField,
} from '@norav/content-schema'

/** What a new field of a kind starts as: the right type, empty. */
export function blankValue(field: FormField): unknown {
  switch (field.control) {
    case 'boolean':
      return false
    case 'select':
      return field.options?.[0]?.value ?? ''
    // A nested list starts empty, not as an empty string: `''` renders no rows
    // either way, but it is the wrong type, so the row fails validation on save
    // until someone adds a child to it.
    case 'repeater':
    case 'gallery':
    case 'tags':
      return []
    case 'group':
      return blankRow(field.fields ?? [])
    case 'link':
      return { label: '', href: '' }
    case 'number':
      return undefined
    default:
      return ''
  }
}

/** Whether a field's condition holds in a row (a field without one always shows). */
export function shownIn(field: FormField, row: unknown): boolean {
  return !field.when || conditionHolds(field.when, getAtPath(row, field.when.field))
}

/**
 * A new row: every field that shows for the row's first values, blank. The
 * fields of a kind the row isn't (a Composer part's other kinds) are left out,
 * so a heading part doesn't carry an empty gallery and quote with it.
 */
export function blankRow(fields: FormField[]): Record<string, unknown> {
  const row: Record<string, unknown> = {}
  for (const field of fields) {
    if (field.when) continue
    const value = blankValue(field)
    if (value !== undefined) row[field.field] = value
  }
  for (const field of fields) {
    if (!field.when || !shownIn(field, row)) continue
    const value = blankValue(field)
    if (value !== undefined) row[field.field] = value
  }
  return row
}

/**
 * A row after one of its fields changed: when that field is what other fields
 * wait for (a part's kind), the fields it now shows start blank rather than
 * undefined, the fields it hides are dropped, so no one is asked to translate
 * words nobody sees, and what was typed into a field both kinds share is kept.
 */
export function withChangedField(fields: FormField[], row: Record<string, unknown>, name: string, value: unknown): Record<string, unknown> {
  const changed: Record<string, unknown> = { ...row, [name]: value }
  const waiting = fields.filter((field) => field.when?.field === name)
  const shown = waiting.filter((field) => shownIn(field, changed))
  const stillShown = new Set(shown.map((field) => field.field))
  const hidden = new Set(waiting.map((field) => field.field).filter((key) => !stillShown.has(key)))
  const kept = Object.fromEntries(Object.entries(changed).filter(([key]) => !hidden.has(key)))
  return shown.reduce<Record<string, unknown>>((next, field) => {
    if (next[field.field] !== undefined) return next
    const blank = blankValue(field)
    return blank === undefined ? next : { ...next, [field.field]: blank }
  }, kept)
}

/** Whether any field in the list waits on this one. */
export const drivesConditions = (fields: FormField[], name: string): boolean =>
  fields.some((field) => field.when?.field === name && !field.when.source)

/**
 * What a list row is called when it is closed: its first named field that
 * has words, rich text read as words, after the label of its kind if it has one.
 */
/**
 * What a closed row is called: its kind, then its first words. A row with no words of its own but
 * a reference, such as a card made from a page, is named for what it is made from.
 */
export function rowTitle(
  fields: FormField[],
  row: Record<string, unknown>,
  itemLabel: string | undefined,
  index: number,
  referenceName?: (value: string) => string | undefined,
): string {
  const kind = fields.find((field) => field.control === 'select' && drivesConditions(fields, field.field))
  const kindLabel = kind?.options?.find((option) => option.value === row[kind.field])?.label
  const labelField = itemLabel ? fields.find((field) => field.field === itemLabel) : undefined
  const candidates = [
    ...(itemLabel && (!labelField || shownIn(labelField, row)) ? [itemLabel] : []),
    ...fields.filter((field) => shownIn(field, row) && ['text', 'textarea', 'richText'].includes(field.control)).map((field) => field.field),
  ]
  let words = ''
  for (const path of candidates) {
    const value = getAtPath(row, path)
    const text = typeof value === 'string' ? richTextToPlain(value).replace(/\s+/g, ' ').trim() : ''
    if (text) {
      words = text
      break
    }
  }
  if (!words && referenceName) {
    const reference = fields.find((field) => field.control === 'reference' && shownIn(field, row) && row[field.field])
    const value = reference ? row[reference.field] : undefined
    // A card read back from a publication holds what its reference resolved to, id included.
    const stored = isResolvedReference(value) ? value.ref : typeof value === 'string' ? value : ''
    const named = stored ? referenceName(stored) : undefined
    if (named) words = `Made from ${named}`
  }
  if (kindLabel && words) return `${kindLabel} · ${words}`
  return kindLabel ?? (words || `Item ${index + 1}`)
}
