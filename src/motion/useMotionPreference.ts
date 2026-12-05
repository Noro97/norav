import { useReducedMotion } from '@/hooks/useReducedMotion'
import type { MotionMode } from './types'

/**
 * `gentle` when the reader asked the OS for less motion, otherwise `full`.
 * The server and the first client render say `full`, so nothing rendered may
 * depend on it; motion modules get it when they start.
 */
export function useMotionPreference(): MotionMode {
  return useReducedMotion() ? 'gentle' : 'full'
}
