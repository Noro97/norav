'use client'

import type { Locale } from '@norav/content-schema'
import { ArrowDownIcon, ArrowUpIcon, CopyIcon, GripIcon, TrashIcon } from '../ui/icons'
import { MoveAnnouncer, useReorder } from '../ui/reorder'
import type { CollectionEntry, EntryDraft } from './entry-drafts'

/**
 * A collection's rows, compared across: shown or hidden, a translation
 * behind, unsaved. A row is dragged by its grip or moved with Alt+↑/↓ on its
 * name; each can be copied or removed.
 */
export function EntryTable({
  entries,
  drafts,
  unsaved,
  locales,
  label,
  busy,
  title,
  onOpen,
  onMove,
  onDuplicate,
  onRemove,
}: {
  entries: CollectionEntry[]
  drafts: Record<string, EntryDraft>
  unsaved: (id: string) => boolean
  locales: readonly Locale[]
  label: string
  busy: boolean
  title: (entry: CollectionEntry) => string
  onOpen: (id: string) => void
  onMove: (from: number, to: number) => void
  onDuplicate: (id: string) => void
  onRemove: (id: string) => void
}) {
  const reorder = useReorder({
    keys: entries.map((entry) => entry.id),
    name: (index) => `“${entries[index] ? title(entries[index]) : 'The row'}”`,
    disabled: busy,
    onMove,
  })

  return (
    <div className="table-wrap">
      <MoveAnnouncer message={reorder.announcement} />
      <table className="table">
        <thead>
          <tr>
            <th scope="col" className="w-12">
              #
            </th>
            <th scope="col">{label}</th>
            <th scope="col">Slug</th>
            <th scope="col">On the site</th>
            <th scope="col">Translations</th>
            {/* Positioned, so its hidden label stays inside the scrolling table and doesn't widen a phone's page. */}
            <th scope="col" className="relative">
              <span className="sr-only">Order, copy and remove</span>
            </th>
          </tr>
        </thead>
        <tbody ref={reorder.listRef}>
          {entries.map((entry, index) => {
            const row = drafts[entry.id]
            const stale = locales.filter((code) => entry.translations[code]?.status === 'stale')
            const name = title(entry)
            return (
              <tr key={entry.id} className="drag-row" {...reorder.rowProps(index, { draggable: false })}>
                <td className="mono faint">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="drag-handle" {...reorder.handleProps(index)} title="Drag to move" aria-hidden="true">
                      <GripIcon />
                    </span>
                    {String(index + 1).padStart(2, '0')}
                  </span>
                </td>
                <td>
                  <button
                    type="button"
                    className="row-link"
                    onClick={() => onOpen(entry.id)}
                    title="Open. Alt+↑ or Alt+↓ moves it."
                    {...reorder.keyProps(index)}
                  >
                    {name}
                  </button>
                  {unsaved(entry.id) && (
                    <span className="dot dot-warn ml-2" title="Unsaved edits">
                      <span className="sr-only">Unsaved edits</span>
                    </span>
                  )}
                </td>
                <td className="mono muted">{row?.slug ?? entry.slug}</td>
                <td>
                  <span className="inline-flex items-center gap-2" style={{ fontSize: '0.875rem' }}>
                    <span className={`dot ${row?.isVisible ? '' : 'dot-off'}`} aria-hidden="true" />
                    {row?.isVisible ? 'Shown' : 'Hidden'}
                  </span>
                </td>
                <td>
                  {stale.length > 0 ? (
                    <span className="badge badge-warn">{stale.join(', ').toUpperCase()} behind</span>
                  ) : (
                    <span className="faint" style={{ fontSize: '0.875rem' }}>
                      Up to date
                    </span>
                  )}
                </td>
                <td>
                  <span className="flex justify-end gap-1">
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => reorder.step(index, -1)}
                      disabled={busy || index === 0}
                      aria-label={`Move ${name} up`}
                      title="Move up (Alt+↑)"
                    >
                      <ArrowUpIcon />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => reorder.step(index, 1)}
                      disabled={busy || index === entries.length - 1}
                      aria-label={`Move ${name} down`}
                      title="Move down (Alt+↓)"
                    >
                      <ArrowDownIcon />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => onDuplicate(entry.id)}
                      disabled={busy}
                      aria-label={`Duplicate ${name}`}
                      title="Duplicate"
                    >
                      <CopyIcon />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => onRemove(entry.id)}
                      disabled={busy}
                      aria-label={`Remove ${name}`}
                      title="Remove. It goes to the Trash."
                    >
                      <TrashIcon />
                    </button>
                  </span>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
