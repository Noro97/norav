'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { apiFetch } from '@/lib/api-client'
import { AUDIT_KINDS, type AuditKind } from '@/lib/audit-kinds'
import type { AuditEntry, AuditItem } from '@/lib/audit-log'
import { useAdmin } from '../shell/admin-context'
import { Notice } from '../ui/feedback'
import { CloseIcon } from '../ui/icons'
import { ScreenBar, ScreenHead, Skeleton } from '../ui/screen'
import { AuditDetail } from './AuditDetail'

const KIND_LABEL: Record<AuditKind, string> = { content: 'Content', publish: 'Publishing', media: 'Media', auth: 'Sign-in' }

interface Filter {
  kind: AuditKind | null
  /** yyyy-mm-dd, in this browser's time zone. */
  from: string
  to: string
  item: AuditItem | null
}

const EMPTY: Filter = { kind: null, from: '', to: '', item: null }

/**
 * A date input's value as the filter takes it: empty, or a whole date. Chrome
 * reports each year digit as it is typed (0002, 0020, 0202), so a year before
 * 1900 or past 9999 is a date still being typed, not one to search for.
 */
function usableDate(value: string): boolean {
  if (!value) return true
  const year = Number(value.slice(0, 4))
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && year >= 1900 && year <= 9999
}

/** The start of a local day as an instant, `days` after the date given. */
function dayStart(date: string, days = 0): string {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number]
  const start = new Date(1900, 0, 1)
  start.setFullYear(year, month - 1, day + days)
  return start.toISOString()
}

const sameItem = (a: AuditItem | null, b: AuditItem | null) =>
  a?.type === b?.type && (a?.id ?? null) === (b?.id ?? null) && (a?.key ?? null) === (b?.key ?? null)

function search(filter: Filter, before?: string): string {
  const params = new URLSearchParams()
  if (filter.kind) params.set('kind', filter.kind)
  if (filter.from) params.set('from', dayStart(filter.from))
  if (filter.to) params.set('to', dayStart(filter.to, 1))
  if (filter.item) {
    params.set('type', filter.item.type)
    if (filter.item.id) params.set('id', filter.item.id)
    if (filter.item.key) params.set('key', filter.item.key)
  }
  if (before) params.set('before', before)
  return params.toString()
}

const dayKey = (iso: string) => new Date(iso).toLocaleDateString('en-CA')

function dayName(key: string): string {
  const today = new Date().toLocaleDateString('en-CA')
  const yesterday = new Date(Date.now() - 86_400_000).toLocaleDateString('en-CA')
  if (key === today) return 'Today'
  if (key === yesterday) return 'Yesterday'
  return new Date(`${key}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
}

const clock = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })

/** Every change made in the admin, newest first, by kind, date and item. */
export function AuditScreen() {
  const { go, userEmail } = useAdmin()
  const [filter, setFilter] = useState<Filter>(EMPTY)
  const [entries, setEntries] = useState<AuditEntry[] | null>(null)
  const [next, setNext] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [open, setOpen] = useState<string | null>(null)
  /**
   * The date inputs hold what is typed, since a half-typed date isn't a
   * filter yet; clearing the filters remounts them empty.
   */
  const [cleared, setCleared] = useState(0)
  const asked = useRef(0)
  const filters = useRef<HTMLDivElement>(null)
  /** Where focus goes once a filter's new list is in, when the button pressed went away. */
  const focusNext = useRef<string | null>(null)

  const load = useCallback(async (current: Filter, before?: string) => {
    const ticket = ++asked.current
    const response = await Promise.resolve()
      .then(() => apiFetch(`/api/admin/audit?${search(current, before)}`))
      .catch(() => null)
    const body = response?.ok ? await response.json().catch(() => null) : null
    // A filter changed while this was on its way: its answer is for a list no longer shown.
    if (ticket !== asked.current) return
    if (!body?.data) {
      setFailed(true)
      setEntries((shown) => shown ?? [])
      return
    }
    setFailed(false)
    setEntries((shown) => (before && shown ? [...shown, ...body.data.entries] : body.data.entries))
    setNext(body.data.next)
  }, [])

  useEffect(() => {
    setEntries(null)
    setOpen(null)
    void load(filter)
    const selector = focusNext.current
    focusNext.current = null
    if (selector) filters.current?.querySelector<HTMLElement>(selector)?.focus()
  }, [filter, load])

  /** Changes the filter, unless nothing would change: a refetch would only flash the list. */
  function refine(patch: Partial<Filter>, focus?: string) {
    const changed = (Object.keys(patch) as (keyof Filter)[]).some((name) =>
      name === 'item' ? !sameItem(patch.item ?? null, filter.item) : patch[name] !== filter[name],
    )
    if (!changed) return
    focusNext.current = focus ?? null
    setFilter({ ...filter, ...patch })
  }

  async function more() {
    if (!next) return
    setLoadingMore(true)
    await load(filter, next)
    setLoadingMore(false)
  }

  const days: { key: string; entries: AuditEntry[] }[] = []
  for (const entry of entries ?? []) {
    const key = dayKey(entry.createdAt)
    const last = days[days.length - 1]
    if (last?.key === key) last.entries.push(entry)
    else days.push({ key, entries: [entry] })
  }
  const filtered = filter.kind || filter.from || filter.to || filter.item

  return (
    <>
      <ScreenBar crumbs={['Admin', 'Audit log']} />
      <div className="screen grid gap-6" style={{ maxWidth: 960 }}>
        <ScreenHead
          title="Audit log"
          lede="Every change made in the admin, newest first: saves, publishes, files and sign-ins. Open a save to see what it changed."
        />

        <div className="audit-filters" role="search" aria-label="Filter the audit log" ref={filters}>
          <div className="segmented" role="group" aria-label="Kind">
            <button type="button" data-kind-all aria-pressed={filter.kind === null} onClick={() => refine({ kind: null })}>
              All
            </button>
            {AUDIT_KINDS.map((kind) => (
              <button key={kind} type="button" aria-pressed={filter.kind === kind} onClick={() => refine({ kind })}>
                {KIND_LABEL[kind]}
              </button>
            ))}
          </div>
          <div className="audit-dates">
            <label className="audit-date">
              <span className="label-mono">From</span>
              <input
                type="date"
                className="input input-mono"
                defaultValue={filter.from}
                key={`from-${cleared}`}
                min="1900-01-01"
                max={filter.to || '9999-12-31'}
                onChange={(event) => usableDate(event.target.value) && refine({ from: event.target.value })}
              />
            </label>
            <label className="audit-date">
              <span className="label-mono">To</span>
              <input
                type="date"
                className="input input-mono"
                defaultValue={filter.to}
                key={`to-${cleared}`}
                min={filter.from || '1900-01-01'}
                max="9999-12-31"
                onChange={(event) => usableDate(event.target.value) && refine({ to: event.target.value })}
              />
            </label>
          </div>
          {filter.item && (
            <span className="tag-chip audit-item-chip">
              Only {filter.item.label}
              <button
                type="button"
                className="tag-remove"
                data-item-chip
                aria-label={`Show every item, not only ${filter.item.label}`}
                onClick={() => refine({ item: null }, '[data-kind-all]')}
              >
                <CloseIcon size={14} />
              </button>
            </span>
          )}
          {filtered && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                focusNext.current = '[data-kind-all]'
                setCleared((times) => times + 1)
                setFilter(EMPTY)
              }}
            >
              Clear filters
            </button>
          )}
        </div>

        {failed && (
          <Notice kind="err">
            The audit log did not load.{' '}
            <button type="button" className="audit-link" onClick={() => void load(filter)}>
              Try again
            </button>
          </Notice>
        )}

        {!entries ? (
          <Skeleton lines={3} />
        ) : entries.length === 0 ? (
          !failed && (
            <div className="empty">
              <h2>{filtered ? 'Nothing matches' : 'Nothing yet'}</h2>
              <p>{filtered ? 'No change fits these filters. Clear one to see more.' : 'Changes appear here as they are made.'}</p>
            </div>
          )
        ) : (
          <div className="grid gap-6">
            {days.map((day) => (
              <section key={day.key} aria-labelledby={`audit-day-${day.key}`}>
                <h2 className="audit-day" id={`audit-day-${day.key}`}>
                  {dayName(day.key)}
                </h2>
                <ol className="audit-list">
                  {day.entries.map((entry) => (
                    <li key={entry.id} className="audit-row" data-kind={entry.kind ?? undefined} data-problem={entry.problem || undefined}>
                      <time className="audit-time mono" dateTime={entry.createdAt} title={new Date(entry.createdAt).toLocaleString('en-GB')}>
                        {clock(entry.createdAt)}
                      </time>
                      <span className="audit-mark" aria-hidden="true" />
                      <div className="grid min-w-0 gap-1">
                        <p className="audit-summary">
                          {entry.problem && <span className="sr-only">Problem: </span>}
                          {entry.summary}
                        </p>
                        <div className="audit-meta">
                          {entry.item && <ItemLink item={entry.item} onGo={go} />}
                          {entry.item && (entry.item.id || entry.item.key) && !sameItem(filter.item, entry.item) && (
                            <button
                              type="button"
                              className="audit-only"
                              aria-label={`Only ${entry.item.label}`}
                              onClick={() => refine({ item: entry.item }, '[data-item-chip]')}
                            >
                              only this
                            </button>
                          )}
                          {entry.actor && entry.actor !== userEmail && <span>{entry.actor}</span>}
                          {entry.kind === 'auth' && entry.ip && <span className="mono">{entry.ip}</span>}
                          <button
                            type="button"
                            className="audit-only"
                            aria-expanded={open === entry.id}
                            aria-controls={`audit-detail-${entry.id}`}
                            aria-label={`What changed: ${entry.summary}`}
                            onClick={() => setOpen(open === entry.id ? null : entry.id)}
                          >
                            {open === entry.id ? 'hide details' : 'what changed'}
                          </button>
                        </div>
                        {open === entry.id && <AuditDetail id={entry.id} detail={entry.detail} />}
                      </div>
                    </li>
                  ))}
                </ol>
              </section>
            ))}
            {next && (
              <button type="button" className="btn btn-outline justify-self-start" disabled={loadingMore} onClick={() => void more()}>
                {loadingMore ? 'Loading…' : 'Show older'}
              </button>
            )}
          </div>
        )}
      </div>
    </>
  )
}

function ItemLink({ item, onGo }: { item: AuditItem; onGo: (view: NonNullable<AuditItem['link']>) => void }) {
  if (!item.link) {
    return <span className={item.gone ? 'audit-gone' : undefined}>{item.gone ? `${item.label} (deleted)` : item.label}</span>
  }
  const link = item.link
  return (
    <button type="button" className="audit-link" onClick={() => onGo(link)}>
      {item.label}
    </button>
  )
}
