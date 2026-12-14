'use client'

import { useEffect, useState } from 'react'
import type { FieldChange, GroupChange } from '@/lib/publish-compare'
import { apiFetch, send } from '@/lib/api-client'
import { dateTime } from '@/lib/format'
import { Dialog } from '../ui/Dialog'
import { Notice } from '../ui/feedback'
import { Skeleton } from '../ui/screen'

export type Side = number | 'drafts'

interface Comparison {
  from: { version: Side; publishedAt: string | null }
  to: { version: Side; publishedAt: string | null }
  same: boolean
  groups: GroupChange[]
}

const KIND = { added: { label: 'added', className: 'badge badge-live' }, removed: { label: 'removed', className: 'badge badge-danger' }, changed: null }

const sideName = (side: Side) => (side === 'drafts' ? 'the drafts' : `version ${side}`)

function Fields({ fields }: { fields: FieldChange[] }) {
  return (
    <ul className="change-lines">
      {fields.map((field) => (
        <li key={`${field.locale ?? '*'}:${field.path}`} className="change-line">
          <span className="mono faint">
            {field.path}
            {field.locale && <span className="compare-locale">{field.locale.toUpperCase()}</span>}
          </span>
          <span className="change-before">{field.before ?? '(nothing)'}</span>
          <span className="change-after">{field.after ?? '(nothing)'}</span>
        </li>
      ))}
    </ul>
  )
}

/**
 * Two versions, field by field: grouped by page, then section, with the text
 * before struck through and the text after under it.
 */
export function VersionCompare({ from, to, onClose }: { from: Side; to: Side; onClose: () => void }) {
  const [comparison, setComparison] = useState<Comparison | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    void send(() => apiFetch(`/api/admin/publications/compare?from=${from}&to=${to}`)).then(({ response, body }) => {
      if (cancelled) return
      if (!response?.ok) setError(body?.error?.message ?? 'The versions could not be compared.')
      else setComparison(body?.data as unknown as Comparison)
    })
    return () => {
      cancelled = true
    }
  }, [from, to])

  const when = (side: Comparison['from']) => (side.publishedAt ? `, ${dateTime(side.publishedAt)}` : '')
  return (
    <Dialog
      wide
      title={`${sideName(from)[0]!.toUpperCase()}${sideName(from).slice(1)} → ${sideName(to)}`}
      subtitle={
        comparison
          ? `From ${sideName(from)}${when(comparison.from)}, to ${sideName(to)}${when(comparison.to)}. Struck through: before.`
          : 'Comparing…'
      }
      onClose={onClose}
    >
      {error && <Notice kind="err">{error}</Notice>}
      {!comparison ? (
        !error && <Skeleton lines={3} />
      ) : comparison.same || comparison.groups.length === 0 ? (
        <p className="muted m-0">They are the same, field for field.</p>
      ) : (
        <ol className="changes" aria-label="Changes, by page">
          {comparison.groups.map((group) => (
            <li key={group.label} className="change-area">
              <div className="change-head">
                <strong className="mono text-tertiary-fg" style={{ fontSize: '0.875rem' }}>
                  {group.label}
                </strong>
                {KIND[group.kind] && <span className={KIND[group.kind]!.className}>{KIND[group.kind]!.label}</span>}
              </div>
              {group.fields.length > 0 && <Fields fields={group.fields} />}
              {group.sections.length > 0 && (
                <ul className="compare-sections">
                  {group.sections.map((section) => (
                    <li key={section.id}>
                      <div className="change-head">
                        <span className="mono text-tertiary-fg" style={{ fontSize: '0.8125rem' }}>
                          {section.label}
                        </span>
                        {KIND[section.kind] && <span className={KIND[section.kind]!.className}>{KIND[section.kind]!.label}</span>}
                      </div>
                      {section.fields.length > 0 && <Fields fields={section.fields} />}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>
      )}
    </Dialog>
  )
}
