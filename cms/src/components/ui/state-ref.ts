'use client'

import { useCallback, useRef, useState, type MutableRefObject } from 'react'

/**
 * State with a ref that always holds its latest value, written in the same
 * call that sets it. A save that awaits the network reads the ref when it
 * comes back, so it settles against what the screen holds now, not the
 * render it started from, and a save that follows straight after another
 * never sends the version the first one replaced.
 */
export function useStateRef<T>(
  initial: T | (() => T),
): [T, MutableRefObject<T>, (update: T | ((current: T) => T)) => void] {
  const [state, setState] = useState(initial)
  const ref = useRef(state)
  const update = useCallback((next: T | ((current: T) => T)) => {
    ref.current = typeof next === 'function' ? (next as (current: T) => T)(ref.current) : next
    setState(ref.current)
  }, [])
  return [state, ref, update]
}
