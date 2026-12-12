import { motion } from '@norav/design-tokens'
import type { MotionMode } from '@/motion/types'

/**
 * A screen switching on: a bright line that reaches the screen's width, then
 * opens to its height. Each half is one `instant` step, so the whole is 200 ms,
 * which no single token says.
 */
export const POWER_ON: Keyframe[] = [
  { transform: 'scale(0.9, 0.02)', opacity: 0, easing: motion.easing.arrive },
  { transform: 'scale(1, 0.02)', opacity: 1, offset: 0.5, easing: motion.easing.arrive },
  { transform: 'none', opacity: 1 },
]

/**
 * Plays once as the terminal opens, a rare thing worth a moment; never in the
 * gentle form. A browser without Web Animations opens it as it is.
 */
export function powerOn(screen: HTMLElement, mode: MotionMode): void {
  if (mode === 'gentle' || typeof screen.animate !== 'function') return
  screen.animate(POWER_ON, { duration: motion.duration.instant * 2 })
}
