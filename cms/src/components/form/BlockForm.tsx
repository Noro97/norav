'use client'

import type { FormField, Locale } from '@norav/content-schema'
import { getAtPath, isLocalizedField, richTextToPlain, slugify } from '@norav/content-schema'
import type { ReactNode } from 'react'
import { isCopied } from '@/lib/page-drafts'
import { useAdmin, pagePath } from '../shell/admin-context'
import { CompareRow, SourceText } from '../translations/SourceText'
import { CopyIcon, RowsIcon } from '../ui/icons'
import { ColorField } from './ColorField'
import { FieldShell, noteId } from './FieldShell'
import { GalleryField } from './GalleryField'
import { LinkField } from './LinkField'
import { MediaField } from './MediaField'
import { NumberInput } from './NumberInput'
import { ReferenceField } from './ReferenceField'
import { RepeaterField } from './RepeaterField'
import { RichTextField } from './RichTextField'
import { TagsField } from './TagsField'
import { blankRow, drivesConditions, rowTitle, shownIn, withChangedField } from './form-values'

/**
 * Renders the editor for one block from its form descriptor.
 *
 * Nothing here knows what a hero is. A new block type ships by adding its
 * definition to the registry — the admin picks it up from `GET /api/admin/schema`.
 *
 * Fields are laid out in panels: the plain fields that sit next to each other
 * share one, named for where they're stored, and every group and list gets its
 * own. Inside a panel a group is a ruled section, never a card in a card. Two
 * fields marked `width: 'half'` share a line where the panel is wide enough.
 */

export type FieldSource = 'content' | 'settings' | 'data'

export interface BlockFormProps {
  fields: FormField[]
  content: Record<string, unknown>
  settings: Record<string, unknown>
  /** Non-localized row data. Collections only; blocks keep theirs in settings. */
  data?: Record<string, unknown>
  /** What is wrong, by field path: the form's own check and the server's refusal. */
  errors?: Record<string, string>
  disabled?: boolean
  locale: Locale
  sourceLocale: Locale
  onChange: (source: FieldSource, path: string, value: unknown) => void
  /** Where a "rows live in a collection" field sends you. */
  onOpenCollection?: (key: string) => void
  /** Outside the source language: copies one field's text from the source. */
  onCopyFromSource?: (path: string) => void
  /** Fields copied from the source and not edited since, by path. */
  copied?: readonly string[]
  /** A field a search hit asked for: the rows around it open. */
  revealPath?: string
  /** Side by side, outside the source language: its words beside each field that translates them. */
  compare?: Compare
}

export interface Compare {
  /** The source language's words, where the form keeps its content. */
  content: Record<string, unknown>
  /** The source as it was when the translation was last reviewed, to mark what changed; null marks nothing. */
  base?: unknown
}

/** The controls whose words are set beside their source. A list's own fields are, one by one. */
const COMPARED = new Set<FormField['control']>(['text', 'textarea', 'richText', 'link'])

/** A field's source words, and what they were at the last review where that is compared. */
function sourceOf(compare: Compare, path: string, rich: boolean, label: string, locale: Locale): ReactNode {
  const hasBase = compare.base !== undefined && compare.base !== null
  return (
    <SourceText
      value={getAtPath(compare.content, path)}
      before={hasBase ? (getAtPath(compare.base, path) ?? '') : undefined}
      locale={locale}
      rich={rich}
      label={label}
    />
  )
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
    const last = sections[sections.length - 1]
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

/** The fields of one panel, group or row, laid out two to a line where they ask and there is room. */
function FieldList({ children }: { children: ReactNode }) {
  return (
    <div className="field-grid">
      <div className="field-cells">{children}</div>
    </div>
  )
}

const rootOf = (form: BlockFormProps, source: FieldSource): Record<string, unknown> =>
  source === 'settings' ? form.settings : source === 'data' ? (form.data ?? {}) : form.content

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
              siblings={props.fields}
              prefix=""
              depth={0}
              {...props}
            />
          )
        }
        const [only] = section.fields
        // A lone field names its own panel; a run of them is named for where
        // it's kept, and a second run from the same place says so.
        if (section.fields.length === 1 && only && only.control !== 'boolean' && !only.when) {
          return (
            <Panel key={`plain:${index}`} title={only.label}>
              <Field field={only} siblings={props.fields} prefix="" depth={0} bare {...props} />
            </Panel>
          )
        }
        const nth = seen[section.source] ?? 0
        seen[section.source] = nth + 1
        const title = nth === 0 ? SOURCE_TITLE[section.source] : `More ${SOURCE_TITLE[section.source].toLowerCase()}`
        return (
          <Panel key={`plain:${index}`} title={title}>
            <FieldList>
              {section.fields.map((field) => (
                <Field
                  key={`${field.source ?? 'content'}:${field.field}`}
                  field={field}
                  siblings={props.fields}
                  prefix=""
                  depth={0}
                  {...props}
                />
              ))}
            </FieldList>
          </Panel>
        )
      })}
    </div>
  )
}

interface FieldProps extends BlockFormProps {
  field: FormField
  /** The fields beside this one, for the conditions they set. */
  siblings: FormField[]
  prefix: string
  /** 0 at the top of the form, where groups and lists are panels; deeper, they're ruled sections. */
  depth: number
  /** The panel around it already carries its name. */
  bare?: boolean
}

const COUNTED = new Set<FormField['control']>(['text', 'textarea', 'richText', 'slug'])

/** A number field's bounds and step, as a line of help. */
export function boundsNote({ min, max, step }: Pick<FormField, 'min' | 'max' | 'step'>): string | undefined {
  const range =
    min !== undefined && max !== undefined
      ? `from ${min} to ${max}`
      : min !== undefined
        ? `at least ${min}`
        : max !== undefined
          ? `at most ${max}`
          : ''
  const steps = step === 1 ? 'whole numbers' : step ? `in steps of ${step}` : ''
  const said = [range, steps].filter(Boolean).join(', ')
  return said ? `${said.charAt(0).toUpperCase()}${said.slice(1)}. The arrow keys step it.` : undefined
}

function Field({ field, siblings, prefix, depth, bare, ...form }: FieldProps) {
  const { pages } = useAdmin()
  const referenceName = (value: string): string | undefined => {
    const [kind, id] = value.split(':')
    if (kind === 'post') return 'a post'
    if (kind === 'entry') return 'a collection row'
    const page = kind === 'page' ? pages.find((candidate) => candidate.id === id) : undefined
    return page ? pagePath(page.slug) : undefined
  }
  const source: FieldSource = field.source ?? 'content'
  const root = rootOf(form, source)
  const row = prefix ? getAtPath(root, prefix) : root

  // A field that waits on another (a part's kind) shows only while that one has its value.
  const conditionRow = field.when?.source && field.when.source !== source ? rootOf(form, field.when.source) : row
  if (!shownIn(field, conditionRow)) return null

  const path = prefix ? `${prefix}.${field.field}` : field.field
  const value = getAtPath(root, path)
  const error = form.errors?.[path]
  const errorAt = (sub: string) => form.errors?.[sub ? `${path}.${sub}` : path]
  const id = `${source}-${path}`
  const notSource = form.locale !== form.sourceLocale

  // A value that is the same in every language is owned by the source locale.
  // Showing it as editable here would invite a change that is silently dropped
  // on save, so it is read-only with a note about where it lives.
  const inherited = !isLocalizedField(field) && notSource
  const lockedNote = `Edited in ${form.sourceLocale.toUpperCase()}`
  const disabled = form.disabled || inherited
  const help = inherited ? lockedNote : field.help
  const compared = Boolean(form.compare) && notSource && !inherited && source === 'content' && COMPARED.has(field.control)

  /** Changes this field. One that others wait on brings their blanks with it. */
  const change = (next: unknown) => {
    if (prefix && drivesConditions(siblings, field.field) && row && typeof row === 'object') {
      form.onChange(source, prefix, withChangedField(siblings, row as Record<string, unknown>, field.field, next))
      return
    }
    form.onChange(source, path, next)
  }

  const child = (next: FormField, nextPrefix: string, nextSiblings: FormField[]) => (
    <Field
      key={next.field}
      field={{ ...next, source }}
      siblings={nextSiblings.map((sibling) => ({ ...sibling, source }))}
      prefix={nextPrefix}
      depth={depth + 1}
      {...form}
    />
  )

  // A field beside its source takes the whole line, whatever width it asks for.
  const cell = (body: ReactNode) => (
    <div className="field-cell" data-width={compared ? undefined : field.width}>
      {body}
    </div>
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
    return cell(
      depth === 0 ? (
        <Panel title={field.label}>{body}</Panel>
      ) : (
        <fieldset className="subgroup">
          <legend>{field.label}</legend>
          {body}
        </fieldset>
      ),
    )
  }

  if (field.control === 'group') {
    const children = <FieldList>{(field.fields ?? []).map((next) => child(next, path, field.fields ?? []))}</FieldList>
    return cell(
      depth === 0 ? (
        <Panel title={field.label} help={help}>
          {children}
        </Panel>
      ) : (
        <fieldset className="subgroup">
          <legend>{field.label}</legend>
          {help && <p className="field-help">{help}</p>}
          {children}
        </fieldset>
      ),
    )
  }

  if (field.control === 'repeater') {
    const rows = Array.isArray(value) ? (value as Record<string, unknown>[]) : []
    const children = field.fields ?? []
    const revealed = form.revealPath?.startsWith(`${path}.`) ? Number(form.revealPath.slice(path.length + 1).split('.')[0]) : NaN
    const list = (
      <RepeaterField
        label={field.label}
        rows={rows}
        itemLabel={field.itemLabel}
        titleOf={(row, index) => rowTitle(children, row, field.itemLabel, index, referenceName)}
        invalidRow={(index) =>
          Object.keys(form.errors ?? {}).some((key) => key === `${path}.${index}` || key.startsWith(`${path}.${index}.`))
        }
        mediaFields={(item) =>
          children
            .filter((c) => c.control === 'media' && (c.accept === undefined || c.accept === 'image') && shownIn(c, item))
            .map((c) => c.field)
        }
        disabled={disabled}
        canAdd={rows.length < (field.max ?? Infinity)}
        canRemove={rows.length > (field.min ?? 0)}
        revealIndex={Number.isInteger(revealed) ? revealed : undefined}
        onChange={(next) => form.onChange(source, path, next)}
        onAdd={() => form.onChange(source, path, [...rows, blankRow(children)])}
        renderFields={(index) => <FieldList>{children.map((next) => child(next, `${path}.${index}`, children))}</FieldList>}
      />
    )
    const limit = field.max !== undefined ? ` of ${field.max}` : ''
    const count = (
      <span className="label-mono flex-none">
        {rows.length}
        {limit} {rows.length === 1 && !limit ? 'item' : 'items'}
      </span>
    )
    return cell(
      depth === 0 ? (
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
      ),
    )
  }

  if (field.control === 'media') {
    return cell(
      <MediaField
        id={id}
        label={field.label}
        help={help}
        accept={field.accept}
        required={field.required}
        value={typeof value === 'string' ? value : ''}
        disabled={disabled}
        error={error}
        hideLabel={bare}
        onChange={change}
      />,
    )
  }

  if (field.control === 'link') {
    const link = (
      <LinkField
        id={id}
        label={field.label}
        hideLabel={bare}
        help={help}
        required={field.required}
        value={value}
        disabled={disabled}
        hrefLocked={notSource}
        lockedNote={lockedNote}
        errors={{ label: errorAt('label'), href: errorAt('href'), whole: error }}
        onChange={change}
      />
    )
    return cell(
      compared && form.compare ? (
        <CompareRow source={sourceOf(form.compare, `${path}.label`, false, field.label, form.sourceLocale)}>{link}</CompareRow>
      ) : (
        link
      ),
    )
  }

  if (field.control === 'gallery') {
    return cell(
      <GalleryField
        id={id}
        label={field.label}
        hideLabel={bare}
        help={help}
        required={field.required}
        value={value}
        min={field.min}
        max={field.max}
        disabled={disabled}
        structureLocked={notSource}
        lockedNote={`Pictures are added and ordered in ${form.sourceLocale.toUpperCase()}.`}
        errorAt={errorAt}
        onChange={change}
      />,
    )
  }

  if (field.control === 'boolean') {
    return cell(
      <div className="grid gap-1.5">
        <label className="switch" htmlFor={id}>
          <input
            id={id}
            type="checkbox"
            role="switch"
            checked={Boolean(value)}
            disabled={disabled}
            onChange={(event) => change(event.target.checked)}
          />
          {field.label}
        </label>
        {help && <p className="field-help">{help}</p>}
        {error && <p className="field-error">{error}</p>}
      </div>,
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

  const numberBounds = field.control === 'number' ? boundsNote(field) : undefined
  const fullHelp = [help, numberBounds].filter(Boolean).join(' ') || undefined
  const hasNote = Boolean(fullHelp || error || missingNote)
  const common = {
    id,
    disabled,
    'aria-invalid': error || missing ? true : undefined,
    'aria-describedby': hasNote ? noteId(id) : undefined,
    'aria-required': field.required || undefined,
  } as const

  const text = typeof value === 'string' ? value : ''
  const used = field.control === 'richText' ? richTextToPlain(text).length : text.length
  const count = COUNTED.has(field.control) && field.maxLength ? { used, max: field.maxLength } : undefined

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
        onChange={(event) => change(event.target.value)}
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
        value={text}
        placeholder={field.placeholder}
        onChange={(event) => change(event.target.value)}
      />
    )
  } else if (field.control === 'richText') {
    control = (
      <RichTextField
        id={id}
        value={text}
        disabled={disabled}
        invalid={Boolean(error)}
        describedBy={common['aria-describedby']}
        labelledBy={`${id}-label`}
        required={field.required}
        placeholder={field.placeholder}
        onChange={change}
      />
    )
  } else if (field.control === 'number') {
    control = (
      <NumberInput
        {...common}
        className="input input-mono max-w-[12em]"
        value={value}
        min={field.min}
        max={field.max}
        step={field.step}
        onCommit={change}
      />
    )
  } else if (field.control === 'date') {
    control = (
      <input
        {...common}
        className="input input-mono max-w-[14em]"
        type="date"
        value={text}
        onChange={(event) => change(event.target.value)}
      />
    )
  } else if (field.control === 'color') {
    control = (
      <ColorField
        id={id}
        value={text}
        disabled={disabled}
        invalid={Boolean(error)}
        describedBy={common['aria-describedby']}
        onChange={change}
      />
    )
  } else if (field.control === 'tags') {
    control = (
      <TagsField
        id={id}
        value={value}
        options={field.options}
        max={field.max}
        labelledBy={`${id}-label`}
        disabled={disabled}
        invalid={Boolean(error)}
        describedBy={common['aria-describedby']}
        onChange={change}
      />
    )
  } else if (field.control === 'reference') {
    control = (
      <ReferenceField
        id={id}
        value={value}
        to={field.to ?? ['page']}
        collection={field.collection}
        disabled={disabled}
        invalid={Boolean(error)}
        describedBy={common['aria-describedby']}
        onChange={change}
      />
    )
  } else if (field.control === 'slug') {
    const fromField = field.from ? siblings.find((sibling) => sibling.field === field.from) : undefined
    // At the top of a form the field it is made from may be kept elsewhere: a row's title is
    // words, its address is data.
    const fromSource = fromField?.source ?? 'content'
    const fromRow = fromField && !prefix && fromSource !== source ? rootOf(form, fromSource) : row
    const fromValue = field.from && fromRow ? getAtPath(fromRow, field.from) : undefined
    control = (
      <div className="flex flex-wrap items-center gap-2">
        <input
          {...common}
          className="input input-mono min-w-0 flex-1"
          type="text"
          value={text}
          spellCheck={false}
          placeholder={field.placeholder ?? 'proof-app'}
          onChange={(event) => change(event.target.value.toLowerCase().replace(/\s+/g, '-'))}
          onBlur={() => text && slugify(text) !== text && change(slugify(text))}
        />
        {fromField && (
          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={disabled || typeof fromValue !== 'string' || !slugify(richTextToPlain(fromValue))}
            onClick={() => typeof fromValue === 'string' && change(slugify(richTextToPlain(fromValue)))}
          >
            From the {fromField.label.toLowerCase()}
          </button>
        )}
      </div>
    )
  } else {
    control = (
      <input
        {...common}
        className="input"
        type="text"
        value={text}
        placeholder={field.placeholder}
        onChange={(event) => change(event.target.value)}
      />
    )
  }

  const copyable = notSource && !inherited && form.onCopyFromSource && !isChoice
  const copyAction = copyable && (
    <button
      type="button"
      className="field-action"
      disabled={form.disabled}
      onClick={() => form.onCopyFromSource?.(path)}
      aria-label={`Copy ${field.label} from ${form.sourceLocale.toUpperCase()}`}
      title={`Copy the ${form.sourceLocale.toUpperCase()} text into this field`}
    >
      <CopyIcon size={14} />
      {form.sourceLocale.toUpperCase()}
    </button>
  )

  return cell(
    <FieldShell
      id={id}
      label={field.label}
      hideLabel={bare}
      required={field.required}
      count={count}
      help={fullHelp}
      errors={[missingNote, error]}
      action={copyAction || undefined}
      flag={notSource && isCopied(form.copied, path) ? `Copied from ${form.sourceLocale.toUpperCase()}` : undefined}
      source={
        compared && form.compare
          ? sourceOf(form.compare, path, field.control === 'richText', field.label, form.sourceLocale)
          : undefined
      }
    >
      {control}
    </FieldShell>,
  )
}
