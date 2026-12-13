import { centre, last } from './layout'
import type { Box, Point } from './types'

/*
 * The pieces a diagram is drawn from. Neutrals for everything that stands
 * still; the secondary green only for what is live (D5): the packet and the
 * outlines that light as it lands. Every live piece starts at opacity 0, so the drawing is complete
 * without its motion.
 */

export const NODE_RADIUS = 8
export const ZONE_RADIUS = 12
/** Where a zone's name sits inside its top-left corner. */
const ZONE_NAME = { x: 12, y: 18 }
const ARROW = { length: 7, half: 3.5 }
/** Half the stroke of a cross that marks a refusal or a loss. */
const CROSS = 4

export const pathOf = (points: readonly Point[]) => points.map((point, index) => `${index ? 'L' : 'M'}${point.x} ${point.y}`).join('')

/** A small triangle at the end of a line, pointing the way its last segment runs. */
function arrowhead(points: readonly Point[]) {
  const tip = last(points)!
  const before = last(points, 1)!
  const dx = Math.sign(tip.x - before.x)
  const dy = Math.sign(tip.y - before.y)
  const base = { x: tip.x - dx * ARROW.length, y: tip.y - dy * ARROW.length }
  return `M${tip.x} ${tip.y}L${base.x - dy * ARROW.half} ${base.y + dx * ARROW.half}L${base.x + dy * ARROW.half} ${base.y - dx * ARROW.half}Z`
}

/** One step: a box with its name, and the outline that lights when the packet lands. */
export function Node({ id, box, label }: { id: string; box: Box; label: string }) {
  const middle = centre(box)
  return (
    <g data-part={id}>
      <rect {...box} rx={NODE_RADIUS} className="fill-tertiary-raised stroke-tertiary-ink/35" />
      <text x={middle.x} y={middle.y} textAnchor="middle" dominantBaseline="central" className="fill-tertiary-ink/80 text-caption">
        {label}
      </text>
      <rect data-glow="" {...box} rx={NODE_RADIUS} opacity={0} strokeWidth={1.5} className="fill-none stroke-secondary-400" />
    </g>
  )
}

/** The system some steps run in, named in its corner. */
export function Zone({ id, box, label }: { id: string; box: Box; label: string }) {
  return (
    <g data-part={id}>
      <rect {...box} rx={ZONE_RADIUS} className="fill-none stroke-tertiary-ink/15" />
      <text x={box.x + ZONE_NAME.x} y={box.y + ZONE_NAME.y} className="fill-tertiary-ink/50 font-mono text-caption uppercase">
        {label}
      </text>
      <rect data-glow="" {...box} rx={ZONE_RADIUS} opacity={0} strokeWidth={1.5} className="fill-none stroke-secondary-400" />
    </g>
  )
}

/** Laid over a zone or a single step when it is down, dimming it. Drawn after the nodes, so it covers them. */
export function Cut({ id, box, step = false }: { id: string; box: Box; step?: boolean }) {
  return <rect data-cut={id} {...box} rx={step ? NODE_RADIUS : ZONE_RADIUS} opacity={0} className="fill-tertiary-bg" />
}

/** An arrow. A request and its answer are dashed. */
export function Edge({ id, line, request }: { id: string; line: readonly Point[]; request?: boolean }) {
  return (
    <g data-edge={id}>
      <path d={pathOf(line)} strokeDasharray={request ? '4 4' : undefined} className="fill-none stroke-tertiary-ink/35" />
      <path d={arrowhead(line)} className="fill-tertiary-ink/35" />
    </g>
  )
}

/** A cross where a run ended badly, so the ending isn't told by colour alone. */
export function Mark({ id, at }: { id: string; at: Point }) {
  return (
    <path
      data-mark={id}
      d={`M${at.x - CROSS} ${at.y - CROSS}L${at.x + CROSS} ${at.y + CROSS}M${at.x + CROSS} ${at.y - CROSS}L${at.x - CROSS} ${at.y + CROSS}`}
      opacity={0}
      strokeWidth={2}
      strokeLinecap="round"
      className="fill-none stroke-status-danger"
    />
  )
}

/** What travels. It sits at the origin; the motion moves it. */
export function Packet() {
  return (
    <g data-packet="" opacity={0}>
      <circle r={9} className="fill-secondary-500/30" />
      <circle r={3.5} className="fill-secondary-400" />
    </g>
  )
}
