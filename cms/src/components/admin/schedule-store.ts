'use client'

import { useEffect, useSyncExternalStore } from 'react'
import type { Schedule, SchedulingState } from '@/lib/schedules'
import { apiFetch } from '@/lib/api-client'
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
  again: false,
  listeners: new Set<() => void>(),
}

const changed = () => store.listeners.forEach((listener) => listener())

/** Reads the schedules again. Every place showing them follows. */
export function readSchedules(): Promise<void> {
  if (store.pending) {
    store.again = true
    return store.pending
  }
  store.pending = apiFetch('/api/admin/schedules')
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
      if (store.again) {
        store.again = false
        void readSchedules()
      }
    })
  return store.pending
}

function subscribe(listener: () => void): () => void {
  store.listeners.add(listener)
  return () => store.listeners.delete(listener)
}

/** The schedules, read on mount, on focus, after a publish and after any change to them. */
export function useSchedules(): Schedules | null {
  const value = useSyncExternalStore(
    subscribe,
    () => store.value,
    () => null,
  )
  useEffect(() => {
    void readSchedules()
    const again = () => void readSchedules()
    window.addEventListener('focus', again)
    window.addEventListener(SCHEDULES_EVENT, again)
    window.addEventListener(PUBLISHED_EVENT, again)
    return () => {
      window.removeEventListener('focus', again)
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
