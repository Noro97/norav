import {
  validateBlockContent,
  validateBlockSettings,
  validateEntryContent,
  validateEntryData,
  type Locale,
  type ValidationResult,
} from '@norav/content-schema'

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

/** Each path's first problem: the one a person fixes first. */
function collect(errors: Record<string, string>, result: ValidationResult<unknown>) {
  if (result.ok) return
  for (const issue of result.issues) errors[issue.path] ??= issue.message
}

/**
 * What the registry would refuse in a section as it stands in the form, by
 * field path, so a problem shows at its field while it is typed and not first
 * in the publish dialog. The server checks again on save and at publish.
 */
export function blockIssues(type: string, content: unknown, settings: unknown): Record<string, string> {
  const errors: Record<string, string> = {}
  collect(errors, validateBlockContent(type, content))
  collect(errors, validateBlockSettings(type, settings))
  return errors
}

/** The same for a collection row: its translated content and its shared data. */
export function entryIssues(collection: string, content: unknown, data: unknown): Record<string, string> {
  const errors: Record<string, string> = {}
  collect(errors, validateEntryContent(collection, content))
  collect(errors, validateEntryData(collection, data))
  return errors
}
