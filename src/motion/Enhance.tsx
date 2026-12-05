import { useEffect, useRef, type ReactNode } from 'react'
import { watchOnScreen, whenIdle, whenInView, whenLoaded } from './schedule'
import type { MotionHandle, MotionModule } from './types'
import { useMotionPreference } from './useMotionPreference'

/** How far below the fold counts as near enough to fetch the chunk. */
const NEAR_MARGIN = '200px'

interface EnhanceProps {
  /**
   * Imports the motion: `() => import('@/motion/lazy/…')`, which makes it a
   * chunk of its own. Define it at module scope, so it keeps one identity.
   */
  load: () => Promise<MotionModule>
  /** Checked once, before anything loads. Heavy forms pass `canRunHeavy`. Keep it a stable function. */
  when?: () => boolean
  className?: string
  /** The static form: the finished design, and all a reader gets if no motion arrives. */
  children: ReactNode
}

/**
 * Static first, motion later. Renders its child on the server and on the
 * first client render, then, once the page has loaded, the element is near
 * the viewport and the main thread is idle, fetches its motion and starts it
 * on the wrapper. The motion plays only while the element is on screen in a
 * visible tab.
 */
export function Enhance({ load, when, className, children }: EnhanceProps) {
  const ref = useRef<HTMLDivElement>(null)
  const mode = useMotionPreference()

  useEffect(() => {
    const root = ref.current
    if (!root || (when && !when())) return

    const controller = new AbortController()
    const { signal } = controller
    let handle: MotionHandle | undefined
    let onScreen = false
    const sync = () => {
      if (!handle) return
      if (onScreen && document.visibilityState === 'visible') handle.play()
      else handle.pause()
    }

    watchOnScreen(root, signal, (next) => {
      onScreen = next
      sync()
    })
    document.addEventListener('visibilitychange', sync, { signal })

    const enhance = async () => {
      await whenLoaded(signal)
      await whenInView(root, NEAR_MARGIN, signal)
      await whenIdle(signal)
      if (signal.aborted) return
      // A chunk can fail to arrive: offline, or its hash gone after a deploy.
      // The static form is the finished design, so it stays, and there is
      // nothing for the reader to be told.
      const motion = await load().catch(() => undefined)
      if (!motion || signal.aborted) return
      handle = motion.start(root, { mode })
      sync()
    }
    void enhance()

    return () => {
      controller.abort()
      handle?.stop()
    }
  }, [load, when, mode])

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  )
}
