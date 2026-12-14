'use client'

import type { FormField, Locale } from '@norav/content-schema'
import { getAtPath } from '@norav/content-schema'
import type { ReactNode } from 'react'
import { useAdmin, pagePath } from '../shell/admin-context'
import { RowsIcon } from '../ui/icons'
import { MediaField } from './MediaField'
import { NumberInput } from './NumberInput'
import { RepeaterField, blankRow } from './RepeaterField'

/**
 * Renders the editor for one block from its form descriptor.
 *
 * Nothing here knows what a hero is. A new block type ships by adding its
 * definition to the registry — the admin picks it up from `GET /api/admin/schema`.
 *
 * Fields are laid out in panels: the plain fields that sit next to each other
 * share one, named for where they're stored, and every group and list gets its
 * own. Inside a panel a group is a ruled section, never a card in a card.
 */

export type FieldSource = 'content' | 'settings' | 'data'

export interface BlockFormProps {
  fields: FormField[]
  content: Record<string, unknown>
  settings: Record<string, unknown>
  /** Non-localized row data. Collections only; blocks keep theirs in settings. */
  data?: Record<string, unknown>
  /** Field paths (as returned by the API) that failed validation. */
  errors?: Record<string, string>
  disabled?: boolean
  locale: Locale
  sourceLocale: Locale
  onChange: (source: FieldSource, path: string, value: unknown) => void
  /** Where a "rows live in a collection" field sends you. */
  onOpenCollection?: (key: string) => void
}

const SOURCE_TITLE: Record<FieldSource, string> = { content: 'Content', settings: 'Settings', data: 'Details' }

const isStructured = (field: FormField) =>
  field.control === 'group' || field.control === 'repeater' || field.control === 'collection'

type Section =
  | { kind: 'plain'; source: FieldSource; fields: FormField[] }
  | { kind: 'structured'; field: FormField }

/** Consecutive plain fields from one source share a panel; the rest stand alone. */
export function sectionFields(fields: FormField[]): Section[] {
  const sections: Section[] = []
  for (const field of fields) {
    const source: FieldSource = field.source ?? 'content'
    if (isStructured(field)) {
      sections.push({ kind: 'structured', field })
      continue
    }
    const last = sections.at(-1)
    if (last?.kind === 'plain' && last.source === source) last.fields.push(field)
    else sections.push({ kind: 'plain', source, fields: [field] })
  }
  return sections
}

export function Panel({
  title,
  help,
  aside,
  children,
}: {
  title: ReactNode
  help?: ReactNode
  aside?: ReactNode
  children: ReactNode
}) {
  return (
    <section className="panel">
      <div className="panel-head">
        <div className="grid min-w-0 gap-1.5">
          <h2 className="panel-title">{title}</h2>
          {help && <p className="field-help">{help}</p>}
        </div>
        {aside}
      </div>
      <div className="panel-body">{children}</div>
    </section>
  )
}

export function BlockForm(props: BlockFormProps) {
  const sections = sectionFields(props.fields)
  const seen: Partial<Record<FieldSource, number>> = {}

  return (
    <div className="grid gap-5">
      {sections.map((section, index) => {
        if (section.kind === 'structured') {
          return (
            <Field
              key={`${section.field.source ?? 'content'}:${section.field.field}`}
              field={section.field}
              prefix=""
              depth={0}
              {...props}
            />
          )
        }
        const [only] = section.fields
        // A lone field names its own panel; a run of them is named for where
        // it's kept, and a second run from the same place says so.
        if (section.fields.length === 1 && only && only.control !== 'boolean') {
          return (
            <Panel key={`plain:${index}`} title={only.label}>
              <Field field={only} prefix="" depth={0} bare {...props} />
            </Panel>
          )
        }
        const nth = seen[section.source] ?? 0
        seen[section.source] = nth + 1
        const title = nth === 0 ? SOURCE_TITLE[section.source] : `More ${SOURCE_TITLE[section.source].toLowerCase()}`
        return (
          <Panel key={`plain:${index}`} title={title}>
            {section.fields.map((field) => (
              <Field key={`${field.source ?? 'content'}:${field.field}`} field={field} prefix="" depth={0} {...props} />
            ))}
          </Panel>
        )
      })}
    </div>
  )
}

interface FieldProps extends BlockFormProps {
  field: FormField
  prefix: string
  /** 0 at the top of the form, where groups and lists are panels; deeper, they're ruled sections. */
  depth: number
  /** The panel around it already carries its name. */
  bare?: boolean
}

function Field({ field, prefix, depth, bare, ...form }: FieldProps) {
  const { pages } = useAdmin()
  const source: FieldSource = field.source ?? 'content'
  const path = prefix ? `${prefix}.${field.field}` : field.field
  const root = source === 'settings' ? form.settings : source === 'data' ? (form.data ?? {}) : form.content
  const value = getAtPath(root, path)
  const error = form.errors?.[path]
  const id = `${source}-${path}`

  // A value that is the same in every language is owned by the source locale.
  // Showing it as editable here would invite a change that is silently dropped
  // on save, so it is read-only with a note about where it lives.
  const inherited = field.localized === false && form.locale !== form.sourceLocale
  const disabled = form.disabled || inherited
  const help = inherited ? `Edited in ${form.sourceLocale.toUpperCase()}` : field.help

  const child = (next: FormField, nextPrefix: string) => (
    <Field
      key={next.field}
      field={{ ...next, source }}
      prefix={nextPrefix}
      depth={depth + 1}
      {...form}
    />
  )

  if (field.control === 'collection') {
    const body = (
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="field-help max-w-[38em]">
          {field.help ?? 'Its rows are kept in a collection of their own, shared by every page that shows them.'}
        </p>
        {field.collection && form.onOpenCollection && (
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => form.onOpenCollection?.(field.collection!)}
          >
            <RowsIcon />
            Edit the rows
          </button>
        )}
      </div>
    )
    return depth === 0 ? (
      <Panel title={field.label}>{body}</Panel>
    ) : (
      <fieldset className="subgroup">
        <legend>{field.label}</legend>
        {body}
      </fieldset>
    )
  }

  if (field.control === 'group') {
    const children = (field.fields ?? []).map((next) => child(next, path))
    return depth === 0 ? (
      <Panel title={field.label} help={help}>
        {children}
      </Panel>
    ) : (
      <fieldset className="subgroup">
        <legend>{field.label}</legend>
        {help && <p className="field-help">{help}</p>}
        {children}
      </fieldset>
    )
  }

  if (field.control === 'repeater') {
    const rows = Array.isArray(value) ? (value as Record<string, unknown>[]) : []
    const children = field.fields ?? []
    const list = (
      <RepeaterField
        label={field.label}
        rows={rows}
        itemLabel={field.itemLabel}
        mediaFields={children.filter((c) => c.control === 'media' && !c.accept).map((c) => c.field)}
        disabled={disabled}
        canAdd={rows.length < (field.max ?? Infinity)}
        canRemove={rows.length > (field.min ?? 0)}
        onChange={(next) => form.onChange(source, path, next)}
        onAdd={() => form.onChange(source, path, [...rows, blankRow(children)])}
        renderFields={(index) => children.map((next) => child(next, `${path}.${index}`))}
      />
    )
    const count = (
      <span className="label-mono flex-none">
        {rows.length} {rows.length === 1 ? 'item' : 'items'}
      </span>
    )
    return depth === 0 ? (
      <Panel title={field.label} help={help} aside={count}>
        {list}
        {error && <p className="field-error">{error}</p>}
      </Panel>
    ) : (
      <fieldset className="subgroup">
        <legend>
          {field.label} <span className="faint mono">{rows.length}</span>
        </legend>
        {help && <p className="field-help">{help}</p>}
        {list}
        {error && <p className="field-error">{error}</p>}
      </fieldset>
    )
  }

  if (field.control === 'media') {
    return (
      <MediaField
        id={id}
        label={field.label}
        help={help}
        accept={field.accept}
        value={typeof value === 'string' ? value : ''}
        disabled={disabled}
        error={error}
        hideLabel={bare}
        onChange={(next) => form.onChange(source, path, next)}
      />
    )
  }

  if (field.control === 'boolean') {
    return (
      <div className="grid gap-1.5">
        <label className="switch" htmlFor={id}>
          <input
            id={id}
            type="checkbox"
            role="switch"
            checked={Boolean(value)}
            disabled={disabled}
            onChange={(event) => form.onChange(source, path, event.target.checked)}
          />
          {field.label}
        </label>
        {help && <p className="field-help">{help}</p>}
        {error && <p className="field-error">{error}</p>}
      </div>
    )
  }

  // A select or page field whose stored value is no longer a choice shows a
  // blank, not the first option it would silently save, and says what went.
  const stored = value === undefined || value === null ? '' : String(value)
  const choices =
    field.control === 'page'
      ? pages.map((page) => ({ value: page.slug, label: pagePath(page.slug) }))
      : (field.options ?? [])
  const isChoice = field.control === 'select' || field.control === 'page'
  const missing = isChoice && stored !== '' && !choices.some((choice) => choice.value === stored)
  const missingNote = !missing
    ? undefined
    : field.control === 'page'
      ? `${pagePath(stored)} is not a page any more. Choose one.`
      : `“${stored}” is no longer one of the choices. Choose one.`

  const common = {
    id,
    disabled,
    'aria-invalid': error || missing ? true : undefined,
    'aria-describedby': help || error || missingNote ? `${id}-note` : undefined,
  } as const

  let control: ReactNode
  if (isChoice) {
    // The pages that exist, rather than a URL typed by hand. A menu item
    // stores the slug and the site derives the address, so this is the
    // whole of what makes renaming a page safe.
    control = (
      <select
        {...common}
        className={field.control === 'page' ? 'input input-mono' : 'input'}
        value={missing ? '' : stored}
        onChange={(event) => form.onChange(source, path, event.target.value)}
      >
        {(missing || stored === '') && <option value="" />}
        {choices.map((choice) => (
          <option key={choice.value} value={choice.value}>
            {choice.label}
          </option>
        ))}
      </select>
    )
  } else if (field.control === 'textarea') {
    control = (
      <textarea
        {...common}
        className="input"
        rows={4}
        value={String(value ?? '')}
        placeholder={field.placeholder}
        onChange={(event) => form.onChange(source, path, event.target.value)}
      />
    )
  } else if (field.control === 'number') {
    control = (
      <NumberInput
        {...common}
        className="input input-mono max-w-[12em]"
        value={value}
        onCommit={(next) => form.onChange(source, path, next)}
      />
    )
  } else {
    control = (
      <input
        {...common}
        className="input"
        type="text"
        value={String(value ?? '')}
        placeholder={field.placeholder}
        onChange={(event) => form.onChange(source, path, event.target.value)}
      />
    )
  }

  return (
    <div className="field">
      <label className={bare ? 'sr-only' : 'field-label'} htmlFor={id}>
        {field.label}
      </label>
      {control}
      {(help || error || missingNote) && (
        <div id={`${id}-note`} className="grid gap-1">
          {help && <p className="field-help">{help}</p>}
          {missingNote && <p className="field-error">{missingNote}</p>}
          {error && <p className="field-error">{error}</p>}
        </div>
      )}
    </div>
  )
}
