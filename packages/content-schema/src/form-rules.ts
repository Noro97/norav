import type { z } from 'zod'
import type { FieldCondition, FormField } from './define-block'
import { STATED_RULES, type StatedRules } from './field-values'
import { getAtPath } from './paths'

/**
 * What the admin learns about a field from its Zod schema: whether it must be
 * filled, how long it may be, the bounds of a number or a list. A block states
 * a limit once, in the schema that guards the database, and the form shows it
 * as a counter, a required mark or a stepper's bounds.
 */

interface ZodInternals {
  _zod: { def: Record<string, unknown> & { type: string } }
}

const defOf = (schema: z.ZodType) => (schema as unknown as ZodInternals)._zod.def

/** Wrappers that change how a value is read, not what it is. */
const PASS_THROUGH = new Set(['optional', 'nullable', 'default', 'prefault', 'catch', 'readonly', 'nonoptional'])

/** The schema under its wrappers. `optional` and `default` mean the field may be absent. */
export function unwrapSchema(schema: z.ZodType): { schema: z.ZodType; optional: boolean } {
  let current = schema
  let optional = false
  for (let depth = 0; depth < 20; depth++) {
    const def = defOf(current)
    if (PASS_THROUGH.has(def.type)) {
      if (def.type === 'optional' || def.type === 'default' || def.type === 'prefault') optional = true
      current = def.innerType as z.ZodType
      continue
    }
    if (def.type === 'pipe') {
      // A preprocess pipes a transform into the schema; a transform pipes the schema into one.
      const out = def.out as z.ZodType
      current = defOf(out).type === 'transform' ? (def.in as z.ZodType) : out
      continue
    }
    if (def.type === 'lazy') {
      current = (def.getter as () => z.ZodType)()
      continue
    }
    break
  }
  return { schema: current, optional }
}

const PRIMITIVE = new Set(['string', 'number', 'boolean', 'enum', 'literal', 'bigint', 'date', 'nan', 'null', 'undefined', 'any', 'unknown', 'record', 'template_literal'])

/** The schemas a path can name, through objects, lists (a number or `*` names an item) and unions. */
export function schemasAt(schema: z.ZodType, path: string): z.ZodType[] {
  let current = [schema]
  for (const key of path ? path.split('.') : []) {
    const next: z.ZodType[] = []
    const visit = (candidate: z.ZodType) => {
      const inner = unwrapSchema(candidate).schema
      const def = defOf(inner)
      if (def.type === 'union') {
        for (const option of def.options as z.ZodType[]) visit(option)
        return
      }
      if (def.type === 'object') {
        const shape = def.shape as Record<string, z.ZodType>
        if (Object.prototype.hasOwnProperty.call(shape, key)) next.push(shape[key]!)
        return
      }
      if (def.type === 'array' && (key === '*' || /^\d+$/.test(key))) next.push(def.element as z.ZodType)
    }
    current.forEach(visit)
    current = next
  }
  return current
}

/** Rules one schema states about the value it checks. */
function rulesOfOne(schema: z.ZodType): StatedRules {
  const stated = STATED_RULES.get(schema)
  if (stated) return stated
  const { schema: inner, optional } = unwrapSchema(schema)
  const innerStated = STATED_RULES.get(inner)
  if (innerStated) return { ...innerStated, required: optional ? false : innerStated.required }
  const def = defOf(inner)
  const rules: StatedRules = {}
  const bag = inner as unknown as { minLength?: number | null; maxLength?: number | null; minValue?: number | null; maxValue?: number | null }
  if (def.type === 'string') {
    if (typeof bag.maxLength === 'number') rules.maxLength = bag.maxLength
    if (!optional && typeof bag.minLength === 'number' && bag.minLength > 0) rules.required = true
  } else if (def.type === 'number') {
    // `.int()` states the safe-integer range, which is no bound a person would set.
    if (typeof bag.minValue === 'number' && Math.abs(bag.minValue) < Number.MAX_SAFE_INTEGER) rules.min = bag.minValue
    if (typeof bag.maxValue === 'number' && Math.abs(bag.maxValue) < Number.MAX_SAFE_INTEGER) rules.max = bag.maxValue
  } else if (def.type === 'array') {
    for (const check of (def.checks as { _zod: { def: { check: string; minimum?: number; maximum?: number } } }[] | undefined) ?? []) {
      const { check: kind, minimum, maximum } = check._zod.def
      if (kind === 'min_length' && typeof minimum === 'number') rules.min = minimum
      if (kind === 'max_length' && typeof maximum === 'number') rules.max = maximum
    }
    if (!optional && (rules.min ?? 0) > 0) rules.required = true
  }
  return rules
}

/**
 * Rules for a path that more than one schema can name (a field shared by two
 * kinds of part): only what they agree on, so a counter never claims a limit
 * one of them doesn't have.
 */
function agreedRules(schemas: z.ZodType[]): StatedRules {
  const all = schemas.map(rulesOfOne)
  const [first, ...rest] = all
  if (!first) return {}
  const agreed: StatedRules = {}
  for (const key of ['required', 'maxLength', 'min', 'max'] as const) {
    const value = first[key]
    if (value !== undefined && rest.every((rules) => rules[key] === value)) (agreed as Record<string, unknown>)[key] = value
  }
  return agreed
}

const isWholeNumber = (schemas: z.ZodType[]): boolean =>
  schemas.length > 0 && schemas.every((schema) => (unwrapSchema(schema).schema as unknown as { isInt?: boolean }).isInt === true)

export interface RuleSchemas {
  content: z.ZodType
  settings?: z.ZodType
  data?: z.ZodType
}

/**
 * The form with each field's rules filled in from its schema. What a field
 * states itself wins: the schema is the floor, and a block may say more.
 */
export function withSchemaRules(fields: FormField[], schemas: RuleSchemas, prefix = '', inheritedSource?: FormField['source']): FormField[] {
  return fields.map((field) => {
    const source = field.source ?? inheritedSource ?? 'content'
    const root = schemas[source]
    const path = prefix ? `${prefix}.${field.field}` : field.field
    const children =
      field.fields &&
      withSchemaRules(field.fields, schemas, field.control === 'repeater' ? `${path}.*` : path, source)
    if (!root) return children ? { ...field, fields: children } : field

    const found = schemasAt(root, path)
    const rules = agreedRules(found)
    const filled: FormField = { ...field }
    if (children) filled.fields = children
    if (filled.required === undefined && rules.required) filled.required = true
    const counts = filled.control === 'text' || filled.control === 'textarea' || filled.control === 'richText' || filled.control === 'slug'
    if (counts && filled.maxLength === undefined && rules.maxLength !== undefined) filled.maxLength = rules.maxLength
    const bounded = filled.control === 'number' || filled.control === 'repeater' || filled.control === 'gallery' || filled.control === 'tags'
    if (bounded) {
      if (filled.min === undefined && rules.min !== undefined) filled.min = rules.min
      if (filled.max === undefined && rules.max !== undefined) filled.max = rules.max
    }
    if (filled.control === 'number' && filled.step === undefined && isWholeNumber(found)) filled.step = 1
    return filled
  })
}

/** Whether a condition holds for the row it sits in. */
export function conditionHolds(condition: FieldCondition, value: unknown): boolean {
  const wanted = Array.isArray(condition.is) ? condition.is : [condition.is]
  return wanted.some((candidate) => candidate === value)
}

/**
 * Whether a field belongs to another kind of the row it sits in: a Composer
 * part's quote when the part is a heading. What such a field still holds was
 * typed before the kind changed, and no one sees it to translate. A condition
 * on another source can't be read from the row, so its field counts.
 */
export function hiddenInRow(field: FormField, row: unknown): boolean {
  return Boolean(field.when && !field.when.source && !conditionHolds(field.when, getAtPath(row, field.when.field)))
}

/** Kinds that hold a structured value the form edits as one control. */
const WHOLE_VALUE: ReadonlySet<FormField['control']> = new Set(['link', 'gallery', 'reference', 'tags'])

export interface FormPath {
  path: string
  source: 'content' | 'settings' | 'data'
  /** The control owns everything under this path too. */
  subtree: boolean
}

/** Every path the form edits, with `*` for a list's items. A `collection` field edits nothing in the block. */
export function formPaths(fields: FormField[], prefix = '', inheritedSource?: FormField['source']): FormPath[] {
  return fields.flatMap((field): FormPath[] => {
    const source = field.source ?? inheritedSource ?? 'content'
    const path = prefix ? `${prefix}.${field.field}` : field.field
    if (field.control === 'collection') return []
    if (field.control === 'group') return formPaths(field.fields ?? [], path, source)
    if (field.control === 'repeater') return formPaths(field.fields ?? [], `${path}.*`, source)
    return [{ path, source, subtree: WHOLE_VALUE.has(field.control) }]
  })
}

/** Every value a schema stores, as a path with `*` for a list's items. A list of plain values is one value. */
export function schemaLeafPaths(schema: z.ZodType, prefix = ''): string[] {
  const inner = unwrapSchema(schema).schema
  const def = defOf(inner)
  if (def.type === 'object') {
    return Object.entries(def.shape as Record<string, z.ZodType>).flatMap(([key, child]) =>
      schemaLeafPaths(child, prefix ? `${prefix}.${key}` : key),
    )
  }
  if (def.type === 'array') {
    const element = unwrapSchema(def.element as z.ZodType).schema
    return PRIMITIVE.has(defOf(element).type) ? [prefix] : schemaLeafPaths(element, `${prefix}.*`)
  }
  if (def.type === 'union') {
    const options = def.options as z.ZodType[]
    if (options.some((option) => PRIMITIVE.has(defOf(unwrapSchema(option).schema).type))) return [prefix]
    return [...new Set(options.flatMap((option) => schemaLeafPaths(option, prefix)))]
  }
  return [prefix]
}
