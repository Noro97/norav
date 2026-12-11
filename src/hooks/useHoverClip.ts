import { useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react'
import { mayMoveOnHover } from '@/motion/hoverMotion'

export interface HoverClip {
  /** For the element someone points at or tabs into: the card, or the row. */
  triggers: {
    onPointerEnter: (event: PointerEvent) => void
    onPointerLeave: () => void
    onPointerDown: () => void
    onPointerUp: () => void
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
  /** What holds the card now: a pointer over it, focus inside it, or both. */
  const holding = useRef({ hover: false, focus: false })
  /**
   * Whether a press is under way. The focus a click or a tap gives the link is
   * not a keyboard reaching it: it would keep a clip playing after the mouse
   * left, and load one for a tap on a touch screen that also has a trackpad.
   */
  const pressing = useRef(false)
  const [mounted, setMounted] = useState(false)
  const [wanted, setWanted] = useState(false)
  const [showing, setShowing] = useState(false)

  const start = (by: 'hover' | 'focus') => {
    if (!src || !mayMoveOnHover()) return
    holding.current = { ...holding.current, [by]: true }
    setMounted(true)
    setWanted(true)
  }
  const stop = (by: 'hover' | 'focus') => {
    holding.current = { ...holding.current, [by]: false }
    if (holding.current.hover || holding.current.focus) return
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
        if (event.pointerType !== 'touch') start('hover')
      },
      onPointerLeave: () => {
        pressing.current = false
        stop('hover')
      },
      onPointerDown: () => {
        pressing.current = true
      },
      onPointerUp: () => {
        pressing.current = false
      },
      onFocus: () => {
        if (!pressing.current) start('focus')
      },
      onBlur: () => stop('focus'),
    },
    mounted,
    showing,
    video: { ref, onPlaying: () => setShowing(wanted) },
  }
}
