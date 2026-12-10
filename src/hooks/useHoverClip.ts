import { useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react'

interface Connection {
  saveData?: boolean
}

/**
 * Asked at the moment someone points or tabs in, not on render: the answer only
 * decides whether a clip loads, and the page's HTML must not depend on it.
 */
function mayPlay(): boolean {
  const connection = (navigator as Navigator & { connection?: Connection }).connection
  return (
    window.matchMedia('(hover: hover) and (pointer: fine)').matches &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches &&
    !connection?.saveData
  )
}

export interface HoverClip {
  /** For the element someone points at or tabs into: the card, or the row. */
  triggers: {
    onPointerEnter: (event: PointerEvent) => void
    onPointerLeave: () => void
    onFocus: () => void
    onBlur: () => void
  }
  /** Whether the clip is in the page: not until the first hover or focus that may play it. */
  mounted: boolean
  /** Whether it is playing now, so it can fade in over the still. */
  showing: boolean
  /** For the `<video>`. */
  video: { ref: RefObject<HTMLVideoElement | null>; onPlaying: () => void }
}

/**
 * A clip that plays while someone points at its card or tabs into it, muted
 * and inline. It isn't in the page until the first time, so it costs nothing
 * to a visit that never points. On leave it pauses and goes back to its first
 * frame, which is the still. It never plays for a tap, a device without a fine
 * pointer, a reader who asked for less motion, or one saving data.
 */
export function useHoverClip(src: string | undefined): HoverClip {
  const ref = useRef<HTMLVideoElement>(null)
  const [mounted, setMounted] = useState(false)
  const [wanted, setWanted] = useState(false)
  const [showing, setShowing] = useState(false)

  const start = () => {
    if (!src || !mayPlay()) return
    setMounted(true)
    setWanted(true)
  }
  const stop = () => {
    setWanted(false)
    setShowing(false)
  }

  useEffect(() => {
    const element = ref.current
    if (!element) return
    if (wanted) {
      void element.play().catch(() => {})
      return
    }
    element.pause()
    element.currentTime = 0
  }, [wanted, mounted])

  return {
    triggers: {
      onPointerEnter: (event) => {
        if (event.pointerType !== 'touch') start()
      },
      onPointerLeave: stop,
      onFocus: start,
      onBlur: stop,
    },
    mounted,
    showing,
    video: { ref, onPlaying: () => setShowing(wanted) },
  }
}
