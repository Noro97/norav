'use client'

import { useEffect, useSyncExternalStore } from 'react'
import type { LiveStatus as Status } from '@/lib/live-status'

/** Dispatched on `window` after a publish or restore, so the status reads the site again. */
export const PUBLISHED_EVENT = 'norav:published'

/** How often to look again while the site builds. A deploy takes a minute or two. */
const BUILDING_POLL_MS = 30_000

export function announcePublished(): void {
  window.dispatchEvent(new Event(PUBLISHED_EVENT))
}

/**
 * One reading shared by every place that shows it, the phone's header and the
 * navigation both, so they agree and the site is asked once.
 */
const store = {
  status: null as Status | null,
  pending: null as Promise<void> | null,
  /** Asked again while a read was on its way, after a publish say, whose answer may predate it. */
  again: false,
  listeners: new Set<() => void>(),
}

function read(): Promise<void> {
  if (store.pending) {
    store.again = true
    return store.pending
  }
  store.pending = fetch('/api/admin/live-status')
    .then((response) => (response.ok ? response.json() : null))
    .catch(() => null)
    .then((body) => {
      // A failed read keeps the last answer: one blip shouldn't blank the line.
      const status = body?.data as Status | undefined
      if (!status) return
      store.status = status
      store.listeners.forEach((listener) => listener())
    })
    .finally(() => {
      store.pending = null
      if (store.again) {
        store.again = false
        void read()
      }
    })
  return store.pending
}

function subscribe(listener: () => void): () => void {
  store.listeners.add(listener)
  return () => store.listeners.delete(listener)
}

/** The live site's state, read on mount, on focus, after a publish, and every 30 s while it builds. */
export function useLiveStatus(): Status | null {
  const status = useSyncExternalStore(
    subscribe,
    () => store.status,
    () => null,
  )

  useEffect(() => {
    void read()
    const again = () => void read()
    window.addEventListener('focus', again)
    window.addEventListener(PUBLISHED_EVENT, again)
    return () => {
      window.removeEventListener('focus', again)
      window.removeEventListener(PUBLISHED_EVENT, again)
    }
  }, [])

  useEffect(() => {
    if (status?.state !== 'building') return
    // An interval, not a timeout per answer, so a failed read doesn't end the polling.
    const timer = window.setInterval(() => void read(), BUILDING_POLL_MS)
    return () => window.clearInterval(timer)
  }, [status])

  return status
}

const host = (site: string) => site.replace(/^https?:\/\//, '')
const minutes = (count: number) => (count < 1 ? 'under a minute' : `${count} min`)
const onVersion = (version: number | null) => (version === null ? 'an older version' : `v${version}`)

interface Line {
  dot: string
  /** The state, short enough for the phone's header. */
  short: string
  text: string
  help?: string
}

export function describeLiveStatus(status: Status): Line | null {
  switch (status.state) {
    case 'unpublished':
      return null
    case 'live':
      return { dot: 'dot', short: `Live v${status.version}`, text: `Live v${status.version} on ${host(status.site)}.` }
    case 'building':
      return {
        dot: 'dot dot-warn',
        short: 'Building',
        text: `Published v${status.version}, site building (${minutes(status.minutes)}).`,
      }
    case 'behind':
      return {
        dot: 'dot dot-danger',
        short: 'Check deploy',
        text:
          status.hook === 'failed'
            ? `Site still on ${onVersion(status.siteVersion)}: the deploy hook failed for v${status.version}. Check the deploy.`
            : `Site still on ${onVersion(status.siteVersion)}, ${minutes(status.minutes)} after v${status.version}: check the deploy.`,
        help: 'Visitors still get the new content once a page loads. Only the first paint is behind.',
      }
    case 'no_hook':
      return {
        dot: 'dot dot-warn',
        short: 'No deploy hook',
        text: `Deploy hook not configured. Site still on ${onVersion(status.siteVersion)}.`,
        help:
          `Set SITE_DEPLOY_HOOK_URL in the CMS's environment to the site's deploy hook, so each publish rebuilds the site. ` +
          `Until then v${status.version} reaches the first paint at the next deploy, and visitors get it once a page loads.`,
      }
    case 'unknown':
      return {
        dot: 'dot dot-off',
        short: 'Site unknown',
        text: `Can't read which version ${host(status.site)} bakes.`,
        help: status.reason,
      }
  }
}

/**
 * The live site against the latest publish, for the admin's frame: in full in
 * the navigation's status panel, and as a dot and a word in the phone's header.
 */
export function LiveStatus({ compact }: { compact?: boolean }) {
  const status = useLiveStatus()
  const line = status ? describeLiveStatus(status) : null
  if (!line) return null

  if (compact) {
    return (
      <span className="live-status-compact" role="status" title={line.text}>
        <span className={line.dot} aria-hidden="true" />
        {line.short}
      </span>
    )
  }

  return (
    <div className="live-status" role="status" aria-live="polite">
      <span className={`${line.dot} mt-1.5`} aria-hidden="true" />
      <div className="min-w-0">
        <p className="m-0">{line.text}</p>
        {line.help && <p className="m-0 mt-1 faint">{line.help}</p>}
      </div>
    </div>
  )
}
