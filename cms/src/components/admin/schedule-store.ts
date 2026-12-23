'use client'

import { useEffect, useSyncExternalStore } from 'react'
import type { Schedule, SchedulingState } from '@/lib/schedules'
import { apiFetch } from '@/lib/api-client'
import { onReturn } from '@/lib/on-return'
import { PUBLISHED_EVENT } from './LiveStatus'

export type { Schedule } from '@/lib/schedules'

export interface Schedules extends SchedulingState {
  pending: Schedule[]
  recent: Schedule[]
}

/** Dispatched on `window` after a schedule is made, moved or cancelled, so every place that shows them reads again. */
const SCHEDULES_EVENT = 'norav:schedules'

export function announceSchedules(): void {
  window.dispatchEvent(new Event(SCHEDULES_EVENT))
}

/** One reading shared by the header, the navigation and History, so they agree. */
const store = {
  value: null as Schedules | null,
  /** The last read failed. The value, if any, is the one before it. */
  failed: false,
  pending: null as Promise<void> | null,
  /** Asked for while a read was running: that read may predate the change, so another follows it. */
  again: null as { quiet: boolean } | null,
  listeners: new Set<() => void>(),
}

const changed = () => store.listeners.forEach((listener) => listener())

/**
 * Reads the schedules again. Every place showing them follows. `quiet` for a
 * read nobody asked for: an expired session doesn't open the sign-in dialog.
 */
export function readSchedules({ quiet = false }: { quiet?: boolean } = {}): Promise<void> {
  if (store.pending) {
    store.again = { quiet: quiet && (store.again?.quiet ?? true) }
    return store.pending
  }
  store.pending = (quiet ? fetch : apiFetch)('/api/admin/schedules')
    .then((response) => (response.ok ? response.json() : null))
    .catch(() => null)
    .then((body) => {
      const value = body?.data as Schedules | undefined
      if (value) store.value = value
      store.failed = !value
      changed()
    })
    .finally(() => {
      store.pending = null
      const next = store.again
      store.again = null
      if (next) void readSchedules(next)
    })
  return store.pending
}

/** How often a publish that is due is asked about, until it has run. */
const DUE_CHECK_MS = 60_000
let dueCheck: ReturnType<typeof setInterval> | undefined

/** The cron runs a schedule without telling this tab, which would go on showing it as waiting. */
function readWhenDue(): void {
  if (store.value?.pending.some((schedule) => Date.parse(schedule.runAt) <= Date.now())) {
    void readSchedules({ quiet: true })
  }
}

function subscribe(listener: () => void): () => void {
  store.listeners.add(listener)
  dueCheck ??= setInterval(readWhenDue, DUE_CHECK_MS)
  return () => {
    store.listeners.delete(listener)
    if (store.listeners.size > 0) return
    clearInterval(dueCheck)
    dueCheck = undefined
  }
}

/** The schedules, read on mount, on focus, after a publish, after any change to them and while one is due. */
export function useSchedules(): Schedules | null {
  const value = useSyncExternalStore(
    subscribe,
    () => store.value,
    () => null,
  )
  useEffect(() => {
    void readSchedules()
    const again = () => void readSchedules()
    const stop = onReturn(() => void readSchedules({ quiet: true }))
    window.addEventListener(SCHEDULES_EVENT, again)
    window.addEventListener(PUBLISHED_EVENT, again)
    return () => {
      stop()
      window.removeEventListener(SCHEDULES_EVENT, again)
      window.removeEventListener(PUBLISHED_EVENT, again)
    }
  }, [])
  return value
}

/** Whether the last read of the schedules failed. */
export function useSchedulesFailed(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => store.failed,
    () => false,
  )
}

/** "The whole site", or the pages by address. */
export function scheduleScope(schedule: Pick<Schedule, 'pages'>): string {
  if (!schedule.pages) return 'the whole site'
  if (schedule.pages.length === 0) return 'pages since deleted'
  return schedule.pages.map((page) => (page.slug === 'home' ? '/' : `/${page.slug}`)).join(', ')
}
