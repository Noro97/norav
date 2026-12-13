'use client'

import type { FormField } from '@norav/content-schema'
import { getAtPath } from '@norav/content-schema'
import { useState, type ReactNode } from 'react'
import { mediaThumbnailSrc } from '@/lib/media-refs'
import { ArrowDownIcon, ArrowUpIcon, ChevronRightIcon, PlusIcon, TrashIcon } from '../ui/icons'

export function blankRow(fields: FormField[]): Record<string, unknown> {
  const row: Record<string, unknown> = {}
  for (const field of fields) {
    row[field.field] =
      field.control === 'boolean'
        ? false
        : field.control === 'select'
          ? (field.options?.[0]?.value ?? '')
          : // A nested list starts empty, not as an empty string: `''` renders
            // no rows either way, but it is the wrong type, so the row fails
            // validation on save until someone adds a child to it.
            field.control === 'repeater'
            ? []
            : field.control === 'group'
              ? blankRow(field.fields ?? [])
              : ''
  }
  return row
}

/**
 * A list of rows, one open at a time, in place.
 *
 * Collapsed, a row shows its number, what it looks like and what identifies
 * it, so the bento grid's ten tiles read as a list rather than a column
 * hundreds of pixels long. Opening one unfolds its fields right there; the
 * list doesn't move, and nothing opens on top of it.
 */
export function RepeaterField({
  label,
  rows,
  itemLabel,
  mediaFields,
  disabled,
  canAdd,
  canRemove,
  onChange,
  onAdd,
  renderFields,
}: {
  label: string
  rows: Record<string, unknown>[]
  itemLabel?: string
  /** The row's image fields. Only these make a thumbnail — a link is a URL too. */
  mediaFields: string[]
  disabled?: boolean
  canAdd: boolean
  canRemove: boolean
  onChange: (rows: Record<string, unknown>[]) => void
  onAdd: () => void
  renderFields: (index: number) => ReactNode
}) {
  const [open, setOpen] = useState<number | null>(null)

  /**
   * The first image in a row, if it has one. Read from the fields declared as
   * media, not from any string that looks like a URL: that guess drew a social
   * link's profile address as a broken image.
   */
  const thumbnail = (row: Record<string, unknown>): string | null => {
    for (const field of mediaFields) {
      const src = mediaThumbnailSrc(row[field])
      if (src) return src
    }
    return null
  }

  const name = (row: Record<string, unknown>, index: number) =>
    (itemLabel ? String(getAtPath(row, itemLabel) ?? '') : '') || `Item ${index + 1}`

  function move(from: number, to: number) {
    if (to < 0 || to >= rows.length) return
    const next = [...rows]
    const [moved] = next.splice(from, 1)
    if (moved) next.splice(to, 0, moved)
    onChange(next)
    if (open === from) setOpen(to)
    else if (open === to) setOpen(from)
  }

  function remove(index: number) {
    if (!window.confirm(`Remove “${name(rows[index] ?? {}, index)}” from ${label}?`)) return
    onChange(rows.filter((_, i) => i !== index))
    setOpen((current) => (current === index ? null : current !== null && current > index ? current - 1 : current))
  }

  const withThumbs = mediaFields.length > 0

  return (
    <div className="grid gap-2">
      {rows.length === 0 && <p className="field-help">Nothing in {label} yet.</p>}
      {rows.map((row, index) => {
        const isOpen = open === index
        const image = withThumbs ? thumbnail(row) : null
        const bodyId = `${label}-${index}-fields`.replace(/\s+/g, '-')
        return (
          <div className="repeat-row" data-open={isOpen} key={index}>
            <div className="repeat-head">
              <button
                type="button"
                className="repeat-toggle"
                aria-expanded={isOpen}
                aria-controls={bodyId}
                onClick={() => setOpen(isOpen ? null : index)}
              >
                <ChevronRightIcon className="chevron flex-none text-tertiary-muted" />
                <span className="row-index">{String(index + 1).padStart(2, '0')}</span>
                {withThumbs &&
                  (image ? (
                    <img className="repeat-thumb" src={image} alt="" loading="lazy" />
                  ) : (
                    <span className="repeat-thumb" aria-hidden="true" />
                  ))}
                <span className="min-w-0 truncate">{name(row, index)}</span>
              </button>
              <button
                type="button"
                className="icon-btn"
                onClick={() => move(index, index - 1)}
                disabled={disabled || index === 0}
                aria-label={`Move ${name(row, index)} up`}
                title="Move up"
              >
                <ArrowUpIcon />
              </button>
              <button
                type="button"
                className="icon-btn"
                onClick={() => move(index, index + 1)}
                disabled={disabled || index === rows.length - 1}
                aria-label={`Move ${name(row, index)} down`}
                title="Move down"
              >
                <ArrowDownIcon />
              </button>
              <button
                type="button"
                className="icon-btn"
                onClick={() => remove(index)}
                disabled={disabled || !canRemove}
                aria-label={`Remove ${name(row, index)}`}
                title="Remove"
              >
                <TrashIcon />
              </button>
            </div>
            {isOpen && (
              <div className="repeat-body" id={bodyId}>
                {renderFields(index)}
              </div>
            )}
          </div>
        )
      })}
      <div>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          disabled={disabled || !canAdd}
          onClick={() => {
            onAdd()
            setOpen(rows.length)
          }}
        >
          <PlusIcon />
          Add to {label}
        </button>
      </div>
    </div>
  )
}
