'use client'

import { useCallback, useEffect, useState } from 'react'

/** How many frames a reveal waits for its field to be drawn before giving up. */
const FRAMES = 30

/**
 * Brings one field into view and focus, for a search hit. The field may not
 * be drawn yet — its section just opened, its row is closed — so `path` asks
 * the form to open the rows around it, and the focus is tried each frame
 * until the field is there.
 */
export function useRevealField() {
  const [target, setTarget] = useState<{ ids: string[]; path: string } | null>(null)

  useEffect(() => {
    if (!target) return
    let frames = 0
    let handle = 0
    const attempt = () => {
      const element = target.ids.map((id) => document.getElementById(id)).find(Boolean)
      if (element) {
        element.scrollIntoView?.({ block: 'center' })
        element.focus({ preventScroll: true })
        setTarget(null)
        return
      }
      frames += 1
      if (frames < FRAMES) handle = window.requestAnimationFrame(attempt)
      else setTarget(null)
    }
    handle = window.requestAnimationFrame(attempt)
    return () => window.cancelAnimationFrame(handle)
  }, [target])

  /** `ids`: where the field may be drawn, the first found taken; a row's field is in its text or its own data. */
  const request = useCallback((ids: string | string[], path: string) => setTarget({ ids: [ids].flat(), path }), [])
  return { request, path: target?.path }
}
