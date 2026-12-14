'use client'

import { useEffect, useState } from 'react'
import { apiFetch } from '@/lib/api-client'
import type { AuditChanges } from '@/lib/audit-changes'

/** A row's own record, as plain lines, for rows no revision describes. */
function recordLines(detail: unknown): [string, string][] {
  if (!detail || typeof detail !== 'object') return []
  return Object.entries(detail as Record<string, unknown>)
    .filter(([, value]) => value !== null && value !== undefined && value !== '')
    .map(([key, value]) => {
      const text = typeof value === 'string' ? value : JSON.stringify(value)
      return [key, text.length > 200 ? `${text.slice(0, 200)}…` : text]
    })
}

/** What one audit row changed: the fields, from its revision, or else what the row itself records. */
export function AuditDetail({ id, detail }: { id: string; detail: unknown }) {
  const [changes, setChanges] = useState<AuditChanges | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const response = await apiFetch(`/api/admin/audit/${id}`).catch(() => null)
      const body = response?.ok ? await response.json().catch(() => null) : null
      if (cancelled) return
      if (body?.data) setChanges(body.data.changes)
      else setFailed(true)
    })()
    return () => {
      cancelled = true
    }
  }, [id])

  const lines = recordLines(detail)
  return (
    <div className="audit-detail" id={`audit-detail-${id}`}>
      <p className="m-0 faint" role="status">
        {failed ? 'The details did not load.' : !changes ? 'Loading…' : ''}
      </p>
      {changes?.revisable && changes.groups.length === 0 && (
        <p className="m-0 faint">
          No revision was kept for this save. Saves by one person within ten minutes keep one revision between them, at the
          first.
        </p>
      )}
      {changes?.groups.map((group, index) => (
        <div key={`${index}-${group.part}`} className="grid gap-1.5">
          <span className="label-mono">{group.part}</span>
          <ul className="change-lines">
            {group.changes.map((change) => (
              <li key={change.path} className="change-line">
                <span className="mono faint">{change.path}</span>
                <span className="change-before">{change.before ?? '(nothing)'}</span>
                <span className="change-after">{change.after ?? '(nothing)'}</span>
              </li>
            ))}
            {group.more > 0 && (
              <li className="faint" style={{ fontSize: '0.8125rem' }}>
                and {group.more} more
              </li>
            )}
          </ul>
        </div>
      ))}
      {changes && changes.groups.length === 0 && lines.length > 0 && (
        <dl className="audit-record">
          {lines.map(([key, value]) => (
            <div key={key}>
              <dt className="mono faint">{key}</dt>
              <dd className="mono">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {changes && !changes.revisable && lines.length === 0 && <p className="m-0 faint">Nothing more was recorded.</p>}
    </div>
  )
}
