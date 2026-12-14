'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { OFFLINE, type SaveOutcome } from '@/lib/save-outcome'

/** How long typing has to pause before it is saved. */
export const AUTOSAVE_DELAY = 1500
/** How often a save that could not reach the server is tried again, besides when the browser says it is back online. */
export const OFFLINE_RETRY = 15_000

/** What the last save came to, for the bar. */
export type LastSave =
  | { state: 'none' }
  | { state: 'saved'; at: Date }
  | { state: 'failed'; outcome: Exclude<SaveOutcome, { kind: 'saved' }> }

export interface SaveStatus {
  /** Something on the screen is not saved yet. */
  dirty: boolean
  saving: boolean
  last: LastSave
}

export interface Autosave {
  status: SaveStatus
  /** Saves everything now, without waiting for the pause: Save all and ⌘S. */
  saveNow: () => Promise<SaveOutcome>
  /** Resolves once no save is running, for an action that must not overlap one. */
  idle: () => Promise<void>
  /**
   * Runs `task` once no save is running, and holds saves that would start on
   * their own until it ends: an action that reads the server again (add,
   * remove, reload) never reads it while a save of the same item is in
   * flight. `saveNow` inside the task still saves. A pause that ended
   * meanwhile saves once the task is done.
   */
  hold: <T>(task: () => Promise<T>) => Promise<T>
}

/**
 * Saves a screen's edits once typing pauses. `revision` changes with every
 * edit and restarts the wait; `flush` saves whatever is unsaved when it runs,
 * reading the screen's latest state, and says how that went.
 *
 * One save runs at a time. A pause that ends while one is running waits for
 * it, then waits again, so a save never starts from state the last one has
 * not settled yet. A refused save waits for the next edit; one that could not
 * reach the server tries again when the browser is back online, and every
 * fifteen seconds meanwhile. While `paused` (a conflict waiting on the
 * person) nothing runs on its own.
 */
export function useAutosave({
  dirty,
  revision,
  flush,
  paused = false,
  delay = AUTOSAVE_DELAY,
}: {
  dirty: boolean
  revision: number
  flush: () => Promise<SaveOutcome>
  paused?: boolean
  delay?: number
}): Autosave {
  const [saving, setSaving] = useState(false)
  const [last, setLast] = useState<LastSave>({ state: 'none' })
  // Bumped when a pause ended during a save, to start the wait again after it.
  const [again, setAgain] = useState(0)
  const flushRef = useRef(flush)
  const running = useRef<Promise<SaveOutcome> | null>(null)
  const queued = useRef(false)
  const mounted = useRef(true)
  const holds = useRef(0)
  const deferred = useRef(false)

  useEffect(() => {
    flushRef.current = flush
  }, [flush])

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  const run = useCallback((): Promise<SaveOutcome> => {
    if (running.current) {
      queued.current = true
      return running.current
    }
    setSaving(true)
    const task = Promise.resolve()
      .then(() => flushRef.current())
      .catch((): SaveOutcome => OFFLINE)
      .then((outcome) => {
        running.current = null
        if (mounted.current) {
          setSaving(false)
          if (outcome.kind !== 'saved') setLast({ state: 'failed', outcome })
          else if (outcome.wrote) setLast({ state: 'saved', at: new Date() })
          else setLast((current) => (current.state === 'failed' ? { state: 'none' } : current))
          if (queued.current) {
            queued.current = false
            setAgain((count) => count + 1)
          }
        }
        return outcome
      })
    running.current = task
    return task
  }, [])

  // A save that starts on its own: after the pause, or a retry. It waits while held.
  const runSoon = useCallback(() => {
    if (holds.current > 0) {
      deferred.current = true
      return
    }
    void run()
  }, [run])

  useEffect(() => {
    if (!dirty || paused) return
    const timer = window.setTimeout(runSoon, delay)
    return () => window.clearTimeout(timer)
  }, [dirty, paused, revision, again, delay, runSoon])

  const offline = last.state === 'failed' && last.outcome.kind === 'offline'
  useEffect(() => {
    if (!offline || !dirty || paused) return
    const timer = window.setInterval(runSoon, OFFLINE_RETRY)
    window.addEventListener('online', runSoon)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('online', runSoon)
    }
  }, [offline, dirty, paused, runSoon])

  const saveNow = useCallback(async () => {
    // A save already running sent an older snapshot; this one sends what is there now.
    if (running.current) await running.current
    return run()
  }, [run])

  const idle = useCallback(async () => {
    while (running.current) await running.current
  }, [])

  const hold = useCallback(async <T,>(task: () => Promise<T>): Promise<T> => {
    holds.current += 1
    try {
      while (running.current) await running.current
      return await task()
    } finally {
      holds.current -= 1
      if (holds.current === 0 && deferred.current) {
        deferred.current = false
        if (mounted.current) setAgain((count) => count + 1)
      }
    }
  }, [])

  return useMemo(
    () => ({ status: { dirty, saving, last }, saveNow, idle, hold }),
    [dirty, saving, last, saveNow, idle, hold],
  )
}

/** Whether the person should hear about a failure: only once something is still unsaved. */
export function shownFailure(status: SaveStatus): Exclude<SaveOutcome, { kind: 'saved' }> | null {
  return status.dirty && status.last.state === 'failed' ? status.last.outcome : null
}
