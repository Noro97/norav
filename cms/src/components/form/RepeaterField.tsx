'use client'

import { getAtPath } from '@norav/content-schema'
import { useState, type ReactNode } from 'react'
import { mediaThumbnailSrc } from '@/lib/media-refs'
import { ArrowDownIcon, ArrowUpIcon, ChevronRightIcon, PlusIcon, TrashIcon } from '../ui/icons'
import { useConfirm } from '../ui/confirm'

let lastKey = 0
const newKey = () => `row-${++lastKey}`

/**
 * A key per row that follows the row, not its position. Rows are plain data
 * with no id of their own, and an index key hands one row's open state and
 * focus to its neighbour when the list is reordered or shortened. The list's
 * own moves keep the keys in step; rows replaced from outside — another
 * language, a reload — keep theirs by position.
 */
export function useRowKeys(count: number) {
  const [keys, setKeys] = useState<string[]>(() => Array.from({ length: count }, newKey))
  let current = keys
  if (keys.length !== count) {
    current =
      keys.length < count ? [...keys, ...Array.from({ length: count - keys.length }, newKey)] : keys.slice(0, count)
    setKeys(current)
  }
  return {
    keys: current,
    /** Keys the row the list is about to grow by, and returns its key. */
    add: () => {
      const key = newKey()
      setKeys((all) => [...all, key])
      return key
    },
    remove: (index: number) => setKeys((all) => all.filter((_, i) => i !== index)),
    move: (from: number, to: number) =>
      setKeys((all) => {
        const next = [...all]
        const [moved] = next.splice(from, 1)
        if (moved) next.splice(to, 0, moved)
        return next
      }),
  }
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
  titleOf,
  invalidRow,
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
  /** What a closed row is called. Without it, the row's `itemLabel` field, else its number. */
  titleOf?: (row: Record<string, unknown>, index: number) => string
  /** Whether something in a row needs fixing, so a closed row says so. */
  invalidRow?: (index: number) => boolean
  /**
   * The row's image fields. Only these make a thumbnail — a link is a URL too. A row with
   * none, such as a Composer part of a kind without a picture, gets no thumbnail at all.
   */
  mediaFields: string[] | ((row: Record<string, unknown>) => string[])
  disabled?: boolean
  canAdd: boolean
  canRemove: boolean
  onChange: (rows: Record<string, unknown>[]) => void
  onAdd: () => void
  renderFields: (index: number) => ReactNode
}) {
  const [openKey, setOpenKey] = useState<string | null>(null)
  const rowKeys = useRowKeys(rows.length)
  const confirm = useConfirm()

  /**
   * The first image in a row, if it has one. Read from the fields declared as
   * media, not from any string that looks like a URL: that guess drew a social
   * link's profile address as a broken image.
   */
  const imageFields = (row: Record<string, unknown>) => (typeof mediaFields === 'function' ? mediaFields(row) : mediaFields)
  const thumbnail = (row: Record<string, unknown>): string | null => {
    for (const field of imageFields(row)) {
      const src = mediaThumbnailSrc(row[field])
      if (src) return src
    }
    return null
  }

  const name = (row: Record<string, unknown>, index: number) =>
    titleOf?.(row, index) ?? ((itemLabel ? String(getAtPath(row, itemLabel) ?? '') : '') || `Item ${index + 1}`)

  function move(from: number, to: number) {
    if (to < 0 || to >= rows.length) return
    const next = [...rows]
    const [moved] = next.splice(from, 1)
    if (moved) next.splice(to, 0, moved)
    onChange(next)
    rowKeys.move(from, to)
  }

  async function remove(index: number) {
    const yes = await confirm({
      title: `Remove “${name(rows[index] ?? {}, index)}”?`,
      body: `It comes out of ${label}. Save to keep the change.`,
      confirmLabel: 'Remove',
      danger: true,
    })
    if (!yes) return
    onChange(rows.filter((_, i) => i !== index))
    rowKeys.remove(index)
  }

  return (
    <div className="grid gap-2">
      {rows.length === 0 && <p className="field-help">Nothing in {label} yet.</p>}
      {rows.map((row, index) => {
        const key = rowKeys.keys[index] ?? `row-at-${index}`
        const isOpen = openKey === key
        const withThumbs = imageFields(row).length > 0
        const image = withThumbs ? thumbnail(row) : null
        const bodyId = `${key}-fields`
        const invalid = invalidRow?.(index) ?? false
        return (
          <div className="repeat-row" data-open={isOpen} data-invalid={invalid || undefined} key={key}>
            <div className="repeat-head">
              <button
                type="button"
                className="repeat-toggle"
                aria-expanded={isOpen}
                aria-controls={bodyId}
                onClick={() => setOpenKey(isOpen ? null : key)}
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
                {invalid && <span className="repeat-flag">Needs a fix</span>}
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
                onClick={() => void remove(index)}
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
            setOpenKey(rowKeys.add())
          }}
        >
          <PlusIcon />
          Add to {label}
        </button>
      </div>
    </div>
  )
}
