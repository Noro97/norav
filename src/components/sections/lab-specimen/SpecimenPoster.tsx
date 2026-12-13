import { ART, GLASS, TILT, VESSELS, WIRE, toArt, type Point, type Vessel } from './geometry'

const round = (value: number) => Math.round(value * 10) / 10
const at = (point: Point) => {
  const [x, y] = toArt(point[0], point[1])
  return `${round(x)} ${round(y)}`
}

/** The wire, curve after curve, as the shader traces it. */
const WIRE_PATH = WIRE.map(([start, c1, c2, end], index) => `${index === 0 ? `M${at(start)}` : ''}C${at(c1)} ${at(c2)} ${at(end)}`).join('')

const RIM = round(VESSELS[0]!.radius * TILT.sin)

function front({ x, height, radius }: Vessel) {
  const [left, top] = toArt(x - radius, height)
  const [right, bottom] = toArt(x + radius, 0)
  const foot = round(bottom - GLASS.base * TILT.cos)
  return {
    body: `M${round(left)} ${round(top)}V${round(bottom)}A${radius} ${RIM} 0 0 0 ${round(right)} ${round(bottom)}V${round(top)}`,
    foot: `M${round(left + GLASS.wall)} ${foot}A${radius} ${RIM} 0 0 0 ${round(right - GLASS.wall)} ${foot}`,
    // The key light is high on the left, so each vessel carries a long highlight down its left side.
    shine: `M${round(left + radius * 0.4)} ${round(top + RIM + 6)}V${round(bottom - 10)}`,
  }
}

const FRONTS = VESSELS.map(front)

/**
 * The specimen as a still: what a reader sees before the canvas arrives, and
 * all they see under reduced motion, Save-Data, a slow device or no WebGL. In
 * the footer it is all there is, small, beside the link into the Lab.
 * Decorative, so it says nothing to a screen reader. It fits its box the way
 * the canvas maps the shader, so the two line up when the canvas fades in.
 * A plate covers it without taking its box, which the canvas measures.
 */
export function SpecimenPoster({ covered = false, className }: { covered?: boolean; className?: string }) {
  return (
    <svg
      viewBox={`0 0 ${ART.width} ${ART.height}`}
      width={ART.width}
      height={ART.height}
      aria-hidden="true"
      focusable="false"
      data-specimen-poster=""
      className={[covered && 'invisible', className].filter(Boolean).join(' ') || undefined}
      fill="none"
      strokeLinecap="round"
    >
      <g stroke="var(--color-tertiary-ink)" strokeOpacity=".35" strokeWidth="1.2">
        {VESSELS.map(({ x, height, radius }) => {
          const [cx, cy] = toArt(x, height)
          return <ellipse key={x} cx={round(cx)} cy={round(cy)} rx={radius} ry={RIM} />
        })}
      </g>
      {/* The wire takes the text colour, so where the poster sits decides it. */}
      <path d={WIRE_PATH} stroke="currentColor" strokeOpacity=".85" strokeWidth="2.4" strokeLinejoin="round" />
      <g stroke="var(--color-tertiary-ink)">
        {FRONTS.map(({ body, foot, shine }) => (
          <g key={body}>
            <path d={body} fill="var(--color-tertiary-ink)" fillOpacity=".04" strokeOpacity=".5" strokeWidth="1.2" />
            <path d={foot} strokeOpacity=".22" strokeWidth="1.2" />
            <path d={shine} strokeOpacity=".28" strokeWidth="3" />
          </g>
        ))}
      </g>
    </svg>
  )
}
