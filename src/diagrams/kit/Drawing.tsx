import { edgeKey, last, layout, stoppedAt, ways, type LayoutName } from './layout'
import { Cut, Edge, Mark, Node, Packet, Zone } from './parts'
import type { DiagramLabels, DiagramSpec, Drawn, Point } from './types'

/** A word the drawing needs. Without one the prerender fails, rather than a blank box going live. */
export function word(spec: DiagramSpec, words: Readonly<Record<string, string>>, id: string): string {
  const found = words[id]
  if (!found) throw new Error(`${spec.id}: no label for ${id}`)
  return found
}

/**
 * Where each run that ends badly shows its cross: where its packet was
 * stopped, on the border it arrives through, whether the last stop refused it
 * or was down. On a border, a cross never sits on a name.
 */
function marks(spec: DiagramSpec, drawn: Drawn): { id: string; at: Point }[] {
  const paths = ways(spec, drawn)
  return spec.scenarios.flatMap((scenario) => {
    if (!scenario.refused && !scenario.down) return []
    const end = last(scenario.stops)!
    const key = `${last(scenario.stops, 1)}>${end}`
    const way = paths[key]
    if (!way) throw new Error(`${spec.id}: ${scenario.id} ends on ${key}, which no line joins`)
    return [{ id: scenario.id, at: last(stoppedAt(spec, way, end))! }]
  })
}

interface DrawingProps {
  spec: DiagramSpec
  labels: DiagramLabels
  name: LayoutName
  className: string
  /**
   * Marks it as a work card's picture, which the schematics' motion runs once on a mouse or
   * keyboard focus (`src/diagrams/schematic/motion.ts`): the wide layout's parts are where
   * that motion expects them.
   */
  schematic?: boolean
}

/** One layout of a diagram, with its words, for the eye: `aria-hidden`, since a figure or a link names it. */
export function Drawing({ spec, labels, name, className, schematic = false }: DrawingProps) {
  const drawn = layout(spec, name)
  const down = [...new Set(spec.scenarios.flatMap((scenario) => (scenario.down ? [scenario.down] : [])))]
  return (
    <svg
      data-drawing={spec.id}
      data-layout={name}
      data-schematic={schematic ? spec.id : undefined}
      aria-hidden="true"
      viewBox={`0 0 ${drawn.width} ${drawn.height}`}
      width={drawn.width}
      height={drawn.height}
      className={`${className} h-auto max-w-full`}
    >
      {spec.zones.map((zone) => (
        <Zone key={zone.id} id={zone.id} box={drawn.zones[zone.id]!} label={word(spec, labels.zones, zone.id)} />
      ))}
      {spec.edges.map((edge) => (
        <Edge key={edgeKey(edge)} id={edgeKey(edge)} line={drawn.edges[edgeKey(edge)]!} request={edge.request} />
      ))}
      {spec.nodes.map((id) => (
        <Node key={id} id={id} box={drawn.nodes[id]!} label={word(spec, labels.nodes, id)} />
      ))}
      {down.map((id) => (
        <Cut key={id} id={id} box={drawn.nodes[id] ?? drawn.zones[id]!} step={spec.nodes.includes(id)} />
      ))}
      {marks(spec, drawn).map((mark) => (
        <Mark key={mark.id} id={mark.id} at={mark.at} />
      ))}
      <Packet />
    </svg>
  )
}
