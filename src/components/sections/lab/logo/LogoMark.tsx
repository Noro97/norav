import { INK, LOGO_BOX, SAMPLE } from './geometry'

/** The Creative Lab logo standing still, with no glass: `LabLogo` is the one that moves. */
export function LogoMark({ className }: { className: string }) {
  const { x, y, width, height } = LOGO_BOX
  return (
    <svg role="img" aria-label="Creative Lab" viewBox={`${x} ${y} ${width} ${height}`} className={`block ${className}`}>
      <path d={INK} fillRule="evenodd" fill="var(--color-tertiary-ink)" />
      <rect x={SAMPLE.x} y={SAMPLE.y} width={SAMPLE.size} height={SAMPLE.size} fill="var(--color-primary-500)" />
    </svg>
  )
}
