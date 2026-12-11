import { edgeKey, layout } from '../kit/layout'
import { NODE_RADIUS, pathOf, ZONE_RADIUS } from '../kit/parts'
import { specFor } from '../specs'

/** Strokes keep their width however small the drawing is shown. */
const HAIRLINE = 'non-scaling-stroke'

/** The packet, larger than a case study's, since the drawing it runs through is shown at about half size. */
const PACKET = { halo: 16, core: 7 }

/**
 * A case study's diagram drawn small for its row in a work index: the same
 * shape from the same spec, without a word, so it says what kind of system it
 * is at a glance and the row's title says which. Zones, lines and steps are
 * neutral and still. The packet and the outlines that light as it lands start
 * hidden, so the drawing is complete without its motion
 * (`src/diagrams/schematic/motion.ts`).
 *
 * The wide layout at every width, scaled into the row's box: the narrow one
 * runs a dozen rows down, too tall for a picture.
 */
export function Schematic({ id }: { id: string | undefined }) {
  const spec = specFor(id)
  if (!spec) return null
  const drawn = layout(spec, 'wide')

  return (
    <svg
      data-schematic={spec.id}
      aria-hidden="true"
      focusable="false"
      viewBox={`0 0 ${drawn.width} ${drawn.height}`}
      width={drawn.width}
      height={drawn.height}
      className="h-full w-full"
    >
      {spec.zones.map((zone) => (
        <rect
          key={zone.id}
          data-zone={zone.id}
          {...drawn.zones[zone.id]!}
          rx={ZONE_RADIUS}
          vectorEffect={HAIRLINE}
          className="fill-none stroke-tertiary-ink/15"
        />
      ))}
      {spec.edges.map((edge) => (
        <path
          key={edgeKey(edge)}
          data-edge={edgeKey(edge)}
          d={pathOf(drawn.edges[edgeKey(edge)]!)}
          strokeDasharray={edge.request ? '6 6' : undefined}
          vectorEffect={HAIRLINE}
          className="fill-none stroke-tertiary-ink/35"
        />
      ))}
      {spec.nodes.map((id) => (
        <g key={id} data-part={id}>
          <rect {...drawn.nodes[id]!} rx={NODE_RADIUS} vectorEffect={HAIRLINE} className="fill-tertiary-raised stroke-tertiary-ink/35" />
          <rect
            data-glow=""
            {...drawn.nodes[id]!}
            rx={NODE_RADIUS}
            opacity={0}
            strokeWidth={1.5}
            vectorEffect={HAIRLINE}
            className="fill-none stroke-secondary-400"
          />
        </g>
      ))}
      <g data-packet="" opacity={0}>
        <circle r={PACKET.halo} className="fill-secondary-500/30" />
        <circle r={PACKET.core} className="fill-secondary-400" />
      </g>
    </svg>
  )
}
