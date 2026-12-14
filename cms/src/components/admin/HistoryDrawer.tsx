'use client'

import { useEffect, useState } from 'react'
import { diffPublications } from '@/lib/publish-diff'
import { dateTime } from '@/lib/format'
import { apiFetch, send } from '@/lib/api-client'
import { Dialog } from '../ui/Dialog'
import { Notice } from '../ui/feedback'
import { Skeleton } from '../ui/screen'
import { HistoryIcon } from '../ui/icons'

/** Which revisions: one thing, and one part of it. As `lib/revisions` keeps them. */
export interface HistoryTarget {
  type: 'block' | 'entry' | 'page' | 'settings' | 'post'
  id?: string
  key?: string
  locale?: string
}

interface Revision {
  id: string
  data: unknown
  replacedAt: string
  replacedBy: string | null
}

const SHOWN = 160
const LINES = 8

function shown(value: unknown): string {
  if (value === undefined || value === null) return '(nothing)'
  if (value === '') return '(empty)'
  const text = typeof value === 'string' ? value : JSON.stringify(value)
  return text.length > SHOWN ? `${text.slice(0, SHOWN)}…` : text
}

function query(target: HistoryTarget): string {
  const params = new URLSearchParams({ type: target.type })
  if (target.id) params.set('id', target.id)
  if (target.key) params.set('key', target.key)
  if (target.locale) params.set('locale', target.locale)
  return params.toString()
}

interface DrawerProps<T> {
  target: HistoryTarget
  /** What the drawer is about, in a few words: "Page settings", "Profile, RU". */
  label: string
  /** What the form holds now, in the shape a revision is put back as. */
  current: T
  /** A revision as the form holds it. Leave out when they're the same shape. */
  toForm?: (data: unknown) => T
  onUse: (value: T, replacedAt: string) => void
  onClose: () => void
}

/**
 * One thing's earlier states, each compared with the form, newest first. The
 * same for a page's settings, a section's, a post, a row and a setting.
 *
 * Choosing one only fills the form: the ordinary save checks it and keeps what
 * it replaces in turn, so putting an old state back can itself be undone.
 */
export function HistoryDrawer<T>({ target, label, current, toForm, onUse, onClose }: DrawerProps<T>) {
  const [revisions, setRevisions] = useState<Revision[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const path = query(target)

  useEffect(() => {
    let cancelled = false
    void send(() => apiFetch(`/api/admin/revisions?${path}`)).then(({ response, body }) => {
      if (cancelled) return
      if (!response?.ok) setError(body?.error?.message ?? 'The earlier versions did not load.')
      else setRevisions((body?.data?.revisions as Revision[] | undefined) ?? [])
    })
    return () => {
      cancelled = true
    }
  }, [path])

  return (
    <Dialog
      drawer
      title="Earlier versions"
      subtitle={`${label}. Each save keeps what it replaces; saves within ten minutes count as one.`}
      onClose={onClose}
    >
      {error && <Notice kind="err">{error}</Notice>}
      {!revisions ? (
        !error && <Skeleton lines={2} />
      ) : revisions.length === 0 ? (
        <div className="empty">
          <h3>No earlier versions</h3>
          <p>Nothing has been saved over this yet. The next save keeps what it replaces here.</p>
        </div>
      ) : (
        <ol className="changes">
          {revisions.map((revision) => {
            const value = toForm ? toForm(revision.data) : (revision.data as T)
            const changes = diffPublications(current, value)
            return (
              <li key={revision.id} className="change-area">
                <div className="change-head">
                  <span className="grid gap-0.5">
                    <strong className="text-tertiary-fg" style={{ fontSize: '0.9375rem' }}>
                      Until {dateTime(revision.replacedAt)}
                    </strong>
                    {revision.replacedBy && <span className="faint mono">replaced by {revision.replacedBy}</span>}
                  </span>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    disabled={changes.length === 0}
                    onClick={() => onUse(value, revision.replacedAt)}
                  >
                    {changes.length === 0 ? 'Same as the form' : 'Put in the form'}
                  </button>
                </div>
                {changes.length > 0 && (
                  <ul className="change-lines">
                    {changes.slice(0, LINES).map((change) => (
                      <li key={change.path} className="change-line">
                        <span className="mono faint">{change.path || '(all of it)'}</span>
                        <span className="change-before">{shown(change.before)}</span>
                        <span className="change-after">{shown(change.after)}</span>
                      </li>
                    ))}
                    {changes.length > LINES && (
                      <li className="faint" style={{ fontSize: '0.8125rem' }}>
                        and {changes.length - LINES} more
                      </li>
                    )}
                  </ul>
                )}
              </li>
            )
          })}
        </ol>
      )}
    </Dialog>
  )
}

/**
 * The button that opens the drawer, and the drawer. One element to place in a
 * form: it closes the drawer before handing the chosen state over.
 */
export function HistoryButton<T>({
  disabled,
  children = 'Earlier versions',
  ...drawer
}: Omit<DrawerProps<T>, 'onClose'> & { disabled?: boolean; children?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(true)} disabled={disabled}>
        <HistoryIcon />
        {children}
      </button>
      {open && (
        <HistoryDrawer
          {...drawer}
          onClose={() => setOpen(false)}
          onUse={(value, replacedAt) => {
            setOpen(false)
            drawer.onUse(value, replacedAt)
          }}
        />
      )}
    </>
  )
}
