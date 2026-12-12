import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { motion } from '@norav/design-tokens'
import { useMotionPreference } from '@/motion/useMotionPreference'
import type { DemoProps } from './DemoFrame'

const CELL = { gridArea: '1 / 1' }
const WAITING = { ...CELL, visibility: 'hidden' } as const

interface ArriveProps extends DemoProps {
  /** False while the demo still has a piece of its own to load, such as NexusRoute's map: it waits unseen, over the blueprint. */
  ready?: boolean
  className?: string
  children: ReactNode
}

/**
 * A demo's root. It takes the blueprint's cell in the frame's stage and fades in as the
 * blueprint fades out, then tells the frame, which takes the blueprint away. The gentle
 * form, a browser without Web Animations, and a demo with no blueprint left appear at
 * once. It comes with the demos' chunks, not the page's.
 */
export function Arrive({ onArrive, ready = true, className, children }: ArriveProps) {
  const ref = useRef<HTMLDivElement>(null)
  const mode = useMotionPreference()

  // Before the first paint, so the demo is never drawn at full opacity first.
  useLayoutEffect(() => {
    if (!ready) return
    const demo = ref.current!
    const blueprint = demo.previousElementSibling
    if (mode === 'gentle' || !blueprint || typeof demo.animate !== 'function') {
      onArrive?.(true)
      return
    }
    const timing = { duration: motion.duration.base, easing: motion.easing.arrive }
    const fadeIn = demo.animate({ opacity: [0, 1] }, timing)
    const fadeOut = blueprint.animate({ opacity: [1, 0] }, { ...timing, fill: 'forwards' })
    fadeOut.onfinish = () => onArrive?.(true)
    return () => {
      fadeIn.cancel()
      fadeOut.cancel()
    }
  }, [mode, onArrive, ready])

  return (
    <div ref={ref} className={className} style={ready ? CELL : WAITING}>
      {children}
    </div>
  )
}
