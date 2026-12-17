import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { motion, useMotionValue } from 'framer-motion'
import { motion as motionTokens } from '@norav/design-tokens'
import { useModalChrome } from '@/hooks/useModalChrome'
import { SPRING } from '@/lib/motion'

/** A viewport point — where the reader clicked to open the modal. */
export interface ModalOrigin {
  x: number
  y: number
}

interface Props {
  onClose: () => void
  /** The dialog's name for a screen reader: words the modal already shows, such as what it is about. */
  label: string
  /**
   * The point the panel grows out of, and shrinks back into. A modal opened
   * from a tile at the bottom of the screen should arrive from there, not
   * materialise in the middle of nowhere — that is what keeps the tile and
   * the panel one thing in the reader's head. Omitted, it grows from its own
   * centre.
   */
  origin?: ModalOrigin | null
  /** The panel's surface: width, rounding, background. Position and layering are the shell's. */
  panelClassName: string
  /** Defaults to the site's standard scrim. */
  backdropClassName?: string
  /** Extra classes on the fixed container — a `z-*` above whatever opened it. */
  containerClassName?: string
  children: ReactNode
}

/**
 * The frame every modal on the site renders inside: the portal, the scrim,
 * the panel and its spring, Escape and scroll-lock.
 *
 * Rendering the shell rather than assembling the same six elements per modal
 * is what makes them behave alike — and what fixes the exit: a modal that
 * wraps *itself* in `AnimatePresence` is unmounted by its parent before the
 * exit animation can run, so it simply vanishes. The `AnimatePresence`
 * belongs at the call site, around the conditional:
 *
 *   <AnimatePresence>{open && <SomeModal onClose={...} />}</AnimatePresence>
 *
 * The panel arrives on a critically damped spring — no overshoot, because
 * nothing threw it — and leaves along the same path it came in on.
 */
export function ModalShell({
  onClose,
  label,
  origin,
  panelClassName,
  backdropClassName = 'bg-tertiary-shade/80',
  containerClassName = 'z-50',
  children,
}: Props) {
  useModalChrome(onClose)

  const panelRef = useRef<HTMLDivElement>(null)
  const originX = useMotionValue(0.5)
  const originY = useMotionValue(0.5)

  // Before the first paint, so the very first frame of the scale already
  // points at the trigger. `offsetLeft/Top` rather than the bounding rect:
  // the panel is mid-transform at that moment and the rect would report the
  // scaled box.
  useLayoutEffect(() => {
    const panel = panelRef.current
    if (!origin || !panel) return
    originX.set((origin.x - panel.offsetLeft) / panel.offsetWidth)
    originY.set((origin.y - panel.offsetTop) / panel.offsetHeight)
  }, [origin, originX, originY])

  // Focus moves into the panel, and the page under it is inert, so Tab stays in the modal. On the
  // way out, after the exit animation, focus goes back to what opened it, unless the reader has
  // put it somewhere else meanwhile.
  useEffect(() => {
    const panel = panelRef.current
    const opener = document.activeElement
    const page = document.getElementById('root')
    const ownsInert = page !== null && !page.inert
    if (ownsInert) page.inert = true
    panel?.focus({ preventScroll: true })
    return () => {
      if (ownsInert) page.inert = false
      const lost = document.activeElement === document.body || (panel?.contains(document.activeElement) ?? true)
      if (lost && opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true })
    }
  }, [])

  return createPortal(
    <motion.div
      className={`fixed inset-0 flex items-center justify-center p-4 ${containerClassName}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: motionTokens.duration.quick / 1000 }}
    >
      <div className={`absolute inset-0 ${backdropClassName}`} onClick={onClose} />

      <motion.div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        data-surface="panel"
        className={`relative focus-visible:outline-none ${panelClassName}`}
        style={{ originX, originY }}
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        transition={SPRING.settle}
      >
        {children}
      </motion.div>
    </motion.div>,
    document.body,
  )
}
