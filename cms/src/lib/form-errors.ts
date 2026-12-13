import type { Locale } from '@norav/content-schema'

export interface FieldProblem {
  path: string
  message: string
}

/**
 * Turns the API's field paths back into form paths for the language on screen.
 * A block's own fields come back under `settings.`, a collection entry's under
 * `data.`; another language's problems are not this form's to show.
 */
export function toFormErrors(
  fields: FieldProblem[] | undefined,
  locale: Locale,
  own: 'settings' | 'data',
): Record<string, string> {
  const errors: Record<string, string> = {}
  const translation = `translations.${locale}.`
  const ownPrefix = `${own}.`
  for (const field of fields ?? []) {
    if (field.path.startsWith(translation)) errors[field.path.slice(translation.length)] = field.message
    else if (field.path.startsWith(ownPrefix)) errors[field.path.slice(ownPrefix.length)] = field.message
  }
  return errors
}

/** The refusal as lines a person can act on: where, then what. */
export function problemLines(fields: FieldProblem[] | undefined): string[] | undefined {
  return fields?.map((field) => `${field.path}: ${field.message}`)
}
