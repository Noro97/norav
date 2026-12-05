/*
 * The waits `Enhance` chains before it fetches a motion chunk. Each resolves
 * once, and never if its signal aborts first, so the steps after an aborted
 * wait simply never run.
 */

/** A busy main thread still gets the motion, this long after it was asked for. */
const IDLE_TIMEOUT_MS = 2000
/** Safari has no requestIdleCallback; a short delay keeps the fetch off the load's own task. */
const IDLE_FALLBACK_MS = 200

export function whenLoaded(signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) return
    if (document.readyState === 'complete') return resolve()
    window.addEventListener('load', () => resolve(), { once: true, signal })
  })
}

/** Resolves once `element` is inside the viewport grown by `rootMargin`. */
export function whenInView(element: Element, rootMargin: string, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        observer.disconnect()
        resolve()
      },
      { rootMargin },
    )
    observer.observe(element)
    signal.addEventListener('abort', () => observer.disconnect(), { once: true })
  })
}

export function whenIdle(signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) return
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(() => resolve(), { timeout: IDLE_TIMEOUT_MS })
      signal.addEventListener('abort', () => window.cancelIdleCallback(id), { once: true })
      return
    }
    const id = setTimeout(resolve, IDLE_FALLBACK_MS)
    signal.addEventListener('abort', () => clearTimeout(id), { once: true })
  })
}

/** Calls `onChange` with whether `element` is on screen, now and on every change, until the signal aborts. */
export function watchOnScreen(element: Element, signal: AbortSignal, onChange: (onScreen: boolean) => void): void {
  const observer = new IntersectionObserver((entries) => {
    const latest = entries[entries.length - 1]
    if (latest) onChange(latest.isIntersecting)
  })
  observer.observe(element)
  signal.addEventListener('abort', () => observer.disconnect(), { once: true })
}
