'use client'

import { getAtPath } from '@norav/content-schema'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { mediaThumbnailSrc } from '@/lib/media-refs'
import { ArrowDownIcon, ArrowUpIcon, ChevronRightIcon, CopyIcon, GripIcon, PlusIcon, TrashIcon } from '../ui/icons'
import { UNDO_WINDOW, useMoveUndo, useToast } from '../ui/toast'
import { MoveAnnouncer, moved, useReorder } from '../ui/reorder'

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
    move: (from: number, to: number) => setKeys((all) => moved(all, from, to)),
    /** Keys a row put back or copied in at `index`, and returns its key. */
    insert: (index: number, key: string = newKey()) => {
      setKeys((all) => [...all.slice(0, index), key, ...all.slice(index)])
      return key
    },
    set: setKeys,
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
  revealIndex,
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
  /** A row a search hit asked for: it opens. */
  revealIndex?: number
  onChange: (rows: Record<string, unknown>[]) => void
  onAdd: () => void
  renderFields: (index: number) => ReactNode
}) {
  const [openKey, setOpenKey] = useState<string | null>(null)
  const rowKeys = useRowKeys(rows.length)
  const toast = useToast()
  const { offer: offerMoveUndo } = useMoveUndo()
  // Undo acts on the list as it is when it is pressed, not as it was when it was offered.
  const latest = useRef({ rows, keys: rowKeys.keys, canAdd })
  useEffect(() => {
    latest.current = { rows, keys: rowKeys.keys, canAdd }
  })
  // A removal's Undo puts a row back into this list, so it goes when the list does.
  const removals = useRef(new Set<number>())
  useEffect(() => {
    const { dismiss } = toast
    const open = removals.current
    return () => {
      for (const id of open) dismiss(id)
    }
  }, [toast])

  const revealKey = revealIndex === undefined ? undefined : rowKeys.keys[revealIndex]
  useEffect(() => {
    if (revealKey) setOpenKey(revealKey)
  }, [revealKey])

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
    const before = rowKeys.keys
    onChange(moved(rows, from, to))
    rowKeys.move(from, to)
    offerMoveUndo(`Moved “${name(rows[from] ?? {}, from)}” to ${to + 1} of ${rows.length}.`, before, (keys) => {
      // Back to the order before the moves, by key, keeping what was typed since.
      const now = latest.current
      if (keys.length !== now.keys.length || !keys.every((key) => now.keys.includes(key))) return
      onChange(keys.map((key) => now.rows[now.keys.indexOf(key)] ?? {}))
      rowKeys.set(keys)
    })
  }

  const reorder = useReorder({
    keys: rowKeys.keys,
    name: (index) => `“${name(rows[index] ?? {}, index)}”`,
    disabled,
    onMove: move,
  })

  /** Removes a row at once; Undo puts it back where it was. */
  function remove(index: number) {
    const row = rows[index]
    const key = rowKeys.keys[index]
    if (!row || !key) return
    const title = name(row, index)
    onChange(rows.filter((_, i) => i !== index))
    rowKeys.remove(index)
    const id = toast.show({
      message: `Removed “${title}” from ${label}.`,
      action: {
        label: 'Undo',
        run: () => {
          const now = latest.current
          if (!now.canAdd) return
          const at = Math.min(index, now.rows.length)
          onChange([...now.rows.slice(0, at), row, ...now.rows.slice(at)])
          rowKeys.insert(at, key)
        },
      },
      duration: UNDO_WINDOW,
      onDismiss: () => removals.current.delete(id),
    })
    removals.current.add(id)
  }

  /** A copy of the row, just below it and open. */
  function duplicate(index: number) {
    const row = rows[index]
    if (!row || !canAdd) return
    onChange([...rows.slice(0, index + 1), structuredClone(row), ...rows.slice(index + 1)])
    setOpenKey(rowKeys.insert(index + 1))
  }

  return (
    <div className="grid gap-2" ref={reorder.listRef}>
      <MoveAnnouncer message={reorder.announcement} />
      {rows.length === 0 && <p className="field-help">Nothing in {label} yet.</p>}
      {rows.map((row, index) => {
        const key = rowKeys.keys[index] ?? `row-at-${index}`
        const isOpen = openKey === key
        const withThumbs = imageFields(row).length > 0
        const image = withThumbs ? thumbnail(row) : null
        const bodyId = `${key}-fields`
        const invalid = invalidRow?.(index) ?? false
        return (
          <div
            className="repeat-row"
            data-open={isOpen}
            data-invalid={invalid || undefined}
            key={key}
            {...reorder.rowProps(index, { draggable: false })}
          >
            <div className="repeat-head">
              <span className="drag-handle" title="Drag to move, or Alt ↑ and Alt ↓ on the row" aria-hidden="true" {...reorder.handleProps(index)}>
                <GripIcon />
              </span>
              <button
                type="button"
                className="repeat-toggle"
                aria-expanded={isOpen}
                aria-controls={bodyId}
                onClick={() => setOpenKey(isOpen ? null : key)}
                {...reorder.keyProps(index)}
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
                onClick={() => reorder.step(index, -1)}
                disabled={disabled || index === 0}
                aria-label={`Move ${name(row, index)} up`}
                title="Move up"
              >
                <ArrowUpIcon />
              </button>
              <button
                type="button"
                className="icon-btn"
                onClick={() => reorder.step(index, 1)}
                disabled={disabled || index === rows.length - 1}
                aria-label={`Move ${name(row, index)} down`}
                title="Move down"
              >
                <ArrowDownIcon />
              </button>
              <button
                type="button"
                className="icon-btn"
                onClick={() => duplicate(index)}
                disabled={disabled || !canAdd}
                aria-label={`Duplicate ${name(row, index)}`}
                title="Duplicate"
              >
                <CopyIcon />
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
