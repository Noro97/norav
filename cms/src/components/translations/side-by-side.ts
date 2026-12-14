'use client'

import { useCallback, useSyncExternalStore } from 'react'

/**
 * Whether a translation is edited beside its source: the English on the left,
 * read-only, and the translation on the right. Kept on this device, the same
 * for every screen, as the preview panel's state is. Off until turned on, or
 * until a cell of the Translations screen opens something.
 */
const KEY = 'norav-cms:side-by-side'
const listeners = new Set<() => void>()
let current: boolean | null = null

function read(): boolean {
  if (current === null) {
    try {
      current = window.localStorage.getItem(KEY) === 'on'
    } catch {
      // Storage refused: off, for this visit.
      current = false
    }
  }
  return current
}

export function setSideBySide(on: boolean): void {
  current = on
  try {
    window.localStorage.setItem(KEY, on ? 'on' : 'off')
  } catch {
    // Kept for this visit only.
  }
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useSideBySide(): [boolean, (on: boolean) => void] {
  const on = useSyncExternalStore(subscribe, read, () => false)
  const set = useCallback((next: boolean) => setSideBySide(next), [])
  return [on, set]
}
