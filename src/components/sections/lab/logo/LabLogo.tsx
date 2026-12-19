import { canRunHeavy } from '@/motion/canRunHeavy'
import { Enhance } from '@/motion/Enhance'
import { INK, LOGO_BOX, SAMPLE } from './geometry'

/** The glass, a chunk of its own that comes once the page has loaded. */
const loadGlass = () => import('@/gl/glass/motion')

/**
 * The Creative Lab logo (owner, 2026-12-20). The HTML holds it standing still; a drop of liquid glass
 * lands on it, bends it and lets go, as in 21st.dev's Liquid Glass Logo Reveal. `width` is any CSS length.
 */
export function LabLogo({ className, width: size }: { className: string; width: string }) {
  const { x, y, width, height } = LOGO_BOX
  return (
    <Enhance load={loadGlass} when={canRunHeavy} className={className}>
      <svg role="img" aria-label="Creative Lab" viewBox={`${x} ${y} ${width} ${height}`} style={{ display: 'block', width: size }}>
        <path d={INK} fillRule="evenodd" fill="var(--color-tertiary-ink)" />
        <rect x={SAMPLE.x} y={SAMPLE.y} width={SAMPLE.size} height={SAMPLE.size} fill="var(--color-primary-500)" />
      </svg>
    </Enhance>
  )
}
