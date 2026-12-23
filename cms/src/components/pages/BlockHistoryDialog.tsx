'use client'

import { useEffect, useState } from 'react'
import { mergeLocale, type Locale } from '@norav/content-schema'
import { apiFetch } from '@/lib/api-client'
import { diffPublications } from '@/lib/publish-diff'
import { dateTime } from '@/lib/format'
import { Dialog } from '../ui/Dialog'
import { Notice } from '../ui/feedback'
import { Skeleton } from '../ui/screen'

interface Revision {
  id: string
  content: Record<string, unknown>
  replacedAt: string
  replacedBy: string | null
}

const SHOWN = 120
const LINES = 6

const shown = (value: unknown) => {
  if (value === undefined) return '(nothing)'
  if (value === '') return '(empty)'
  const text = typeof value === 'string' ? value : JSON.stringify(value)
  return text.length > SHOWN ? `${text.slice(0, SHOWN)}…` : text
}

/**
 * A section's earlier texts in the language on screen, each compared with what
 * the form holds now.
 *
 * Choosing one only fills the form. Save does the rest, so an old text that no
 * longer fits the section's fields is refused like any other edit, and the
 * text it replaces becomes a revision in turn.
 */
export function BlockHistoryDialog({
  blockId,
  label,
  locale,
  sourceLocale,
  source,
  current,
  onUse,
  onClose,
}: {
  blockId: string
  label: string
  locale: Locale
  sourceLocale: Locale
  /** The source-language text, which a translation is laid over. */
  source: Record<string, unknown>
  current: Record<string, unknown>
  onUse: (content: Record<string, unknown>, replacedAt: string) => void
  onClose: () => void
}) {
  const [revisions, setRevisions] = useState<Revision[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const response = await apiFetch(`/api/admin/blocks/${blockId}/revisions?locale=${locale}`).catch(() => null)
      const body = await response?.json().catch(() => null)
      if (cancelled) return
      if (!response?.ok) setError(body?.error?.message ?? 'The earlier versions did not load.')
      else setRevisions(body.data.revisions)
    })()
    return () => {
      cancelled = true
    }
  }, [blockId, locale])

  // A translation is stored as the fields it owns. The form shows it laid over
  // the source, so that's what it's compared with and what goes back in.
  const resolved = (revision: Revision) =>
    locale === sourceLocale ? revision.content : (mergeLocale(source, revision.content) as Record<string, unknown>)

  return (
    <Dialog
      title="Earlier versions"
      subtitle={`${label}, ${locale.toUpperCase()}. Each save keeps the text it replaces.`}
      wide
      onClose={onClose}
    >
      {error && <Notice kind="err">{error}</Notice>}
      {!revisions ? (
        !error && <Skeleton lines={2} />
      ) : revisions.length === 0 ? (
        <div className="empty">
          <h2>No earlier text</h2>
          <p>This section has not been saved in {locale.toUpperCase()} since it was created.</p>
        </div>
      ) : (
        <ol className="changes">
          {revisions.map((revision) => {
            const content = resolved(revision)
            const changes = diffPublications(current, content)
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
                    onClick={() => onUse(content, revision.replacedAt)}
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
