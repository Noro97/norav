import { BEZEL, HUB, RINGS, SCALE, SPOKES, SWEEP_START } from '@/gl/radar/scope'
import { canRunHeavy } from '@/motion/canRunHeavy'
import { Enhance } from '@/motion/Enhance'
import styles from './radar-scope.css?inline'

/** The radar itself, a chunk of its own that comes once the page has loaded. */
const loadRadar = () => import('@/gl/radar/motion')

/** The drawing's box is a thousand units across, with the scope's centre at 0. */
const HALF = 500
const RADIUS = HALF * SCALE
/** Round the degree circle: every 2°, every 10° and every 30°, each longer than the last. */
const TICKS = [
  { count: 180, length: 0.016, level: 'minor' },
  { count: 36, length: 0.03, level: 'middle' },
  { count: 12, length: 0.05, level: 'major' },
] as const
const AXES = [0, 90, 180, 270]

const rings = Array.from({ length: RINGS }, (_, index) => index + 1)
const spokes = Array.from({ length: SPOKES }, (_, index) => (index * 360) / SPOKES)

/**
 * React Bits' Radar (owner, 2026-12-19). The HTML holds the scope standing still, which draws itself
 * in as the page opens; the sweep, its afterglow and the contacts are a shader over it, which takes
 * the sweep on from where it stands here. A decoration, so a screen reader hears nothing of it.
 */
export function RadarScope() {
  return (
    <Enhance load={loadRadar} when={canRunHeavy} className="radar">
      {/* With the scope rather than in the page's stylesheet: only this page has one. */}
      <style>{styles}</style>
      <div aria-hidden="true" className="radar-glow" style={{ rotate: `${SWEEP_START}rad` }} />
      <svg aria-hidden="true" viewBox={`${-HALF} ${-HALF} ${2 * HALF} ${2 * HALF}`} className="radar-scope">
        {rings.map((ring) => (
          <circle
            key={ring}
            r={(RADIUS * ring) / RINGS}
            pathLength={1}
            className={ring === RINGS ? 'radar-ring radar-ring--outer' : 'radar-ring'}
            style={{ animationDelay: `${ring * 0.15}s` }}
          />
        ))}
        <g className="radar-marks">
          {spokes.map((angle) => (
            <line key={angle} y1={-RADIUS * 0.1} y2={-RADIUS} transform={`rotate(${angle})`} className="radar-spoke" />
          ))}
          {AXES.map((angle) => (
            <g key={angle} transform={`rotate(${angle})`}>
              <line y1={-RADIUS * 0.05} y2={-RADIUS} className="radar-axis" />
              <line y1={-RADIUS * 0.1} y2={-RADIUS} pathLength={RINGS * 5 * 0.9} className="radar-range" />
            </g>
          ))}
          <circle r={RADIUS * HUB} className="radar-hub" />
          <circle r={RADIUS * BEZEL} className="radar-bezel" />
          {TICKS.map(({ count, length, level }) => (
            <circle
              key={level}
              r={RADIUS * (1 + length / 2)}
              pathLength={count}
              strokeWidth={RADIUS * length}
              className={`radar-ticks radar-ticks--${level}`}
            />
          ))}
        </g>
      </svg>
    </Enhance>
  )
}
