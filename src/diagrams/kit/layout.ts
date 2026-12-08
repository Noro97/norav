import type { Box, DiagramSpec, Drawn, EdgeSpec, Point } from './types'

export type LayoutName = keyof DiagramSpec['layouts']

/** Room inside a zone's border: its name sits in the top. */
export const ZONE_PAD = { x: 12, top: 28, bottom: 12 }
/** How far outside every box a request runs, to the right and over the top. */
const LANE = 20
/** Round the whole drawing, for strokes and arrowheads. */
const MARGIN = 8

const right = (box: Box) => box.x + box.width
const bottom = (box: Box) => box.y + box.height
export const centre = (box: Box): Point => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 })

export const edgeKey = (edge: Pick<EdgeSpec, 'from' | 'to'>) => `${edge.from}>${edge.to}`

/** The last item, or the one `back` places before it. `lib` is ES2020, which has no `.at()`. */
export const last = <T>(items: readonly T[], back = 0): T | undefined => items[items.length - 1 - back]

/** The smallest box round some boxes, with a zone's padding. */
function around(boxes: Box[]): Box {
  const x = Math.min(...boxes.map((box) => box.x)) - ZONE_PAD.x
  const y = Math.min(...boxes.map((box) => box.y)) - ZONE_PAD.top
  return {
    x,
    y,
    width: Math.max(...boxes.map(right)) + ZONE_PAD.x - x,
    height: Math.max(...boxes.map(bottom)) + ZONE_PAD.bottom - y,
  }
}

/** From one node to another: straight between the sides that face, or turning once through the gap between columns. */
function between(from: Box, to: Box): Point[] {
  const [a, b] = [centre(from), centre(to)]
  if (from.x === to.x) {
    return to.y > from.y
      ? [{ x: a.x, y: bottom(from) }, { x: b.x, y: to.y }]
      : [{ x: a.x, y: from.y }, { x: b.x, y: bottom(to) }]
  }
  const forward = to.x > from.x
  const leave = forward ? right(from) : from.x
  const enter = forward ? to.x : right(to)
  if (from.y === to.y) return [{ x: leave, y: a.y }, { x: enter, y: b.y }]
  const middle = (leave + enter) / 2
  return [
    { x: leave, y: a.y },
    { x: middle, y: a.y },
    { x: middle, y: b.y },
    { x: enter, y: b.y },
  ]
}

/**
 * Through the lane right of everything: out of a node's right side, along the
 * lane, and in from the right side of a system or a node, or, when a box that
 * doesn't hold it stands in the way there, over the top and down into it.
 */
function aroundTo(from: Box, to: Box, everything: Box[], others: Box[]): Point[] {
  const lane = Math.max(...everything.map(right)) + LANE
  const start = { x: right(from), y: centre(from).y }
  const out = { x: lane, y: start.y }
  const level = centre(to).y
  const blocked = others.some((box) => box.y < level && bottom(box) > level && right(box) > right(to))
  if (!blocked) return [start, out, { x: lane, y: level }, { x: right(to), y: level }]
  const top = Math.min(...everything.map((box) => box.y)) - LANE
  return [start, out, { x: lane, y: top }, { x: centre(to).x, y: top }, { x: centre(to).x, y: to.y }]
}

const mapValues = <T, U>(record: Readonly<Record<string, T>>, map: (value: T) => U): Record<string, U> =>
  Object.fromEntries(Object.entries(record).map(([key, value]) => [key, map(value)]))

/** One layout of a diagram worked out: its boxes and lines, moved so the drawing starts at its margin. */
export function layout(spec: DiagramSpec, name: LayoutName): Drawn {
  const { node, gap, place } = spec.layouts[name]
  const nodes = mapValues(place, ([column, row]) => ({
    x: column * (node.width + gap.x),
    y: row * (node.height + gap.y),
    width: node.width,
    height: node.height,
  }))
  const zones = Object.fromEntries(spec.zones.map((zone) => [zone.id, around(zone.nodes.map((id) => nodes[id]!))]))
  const everything = [...Object.values(nodes), ...Object.values(zones)]
  const edges = Object.fromEntries(
    spec.edges.map((edge) => {
      const from = nodes[edge.from]!
      const toNode = nodes[edge.to]
      if (toNode && !edge.around) return [edgeKey(edge), between(from, toNode)]
      const inside = toNode ? [edge.to] : spec.zones.find((zone) => zone.id === edge.to)!.nodes
      const holding = spec.zones.filter((zone) => zone.id === edge.to || zone.nodes.includes(edge.to)).map((zone) => zone.id)
      const others = [
        ...Object.entries(zones).filter(([id]) => !holding.includes(id)),
        ...Object.entries(nodes).filter(([id]) => !inside.includes(id)),
      ].map(([, box]) => box)
      return [edgeKey(edge), aroundTo(from, toNode ?? zones[edge.to]!, everything, others)]
    }),
  )

  const boxes = [...Object.values(nodes), ...Object.values(zones)]
  const points = Object.values(edges).flat()
  const dx = MARGIN - Math.min(...boxes.map((box) => box.x), ...points.map((point) => point.x))
  const dy = MARGIN - Math.min(...boxes.map((box) => box.y), ...points.map((point) => point.y))
  const move = (box: Box): Box => ({ ...box, x: box.x + dx, y: box.y + dy })
  const shift = (point: Point): Point => ({ x: point.x + dx, y: point.y + dy })

  return {
    width: Math.max(...boxes.map(right), ...points.map((point) => point.x)) + dx + MARGIN,
    height: Math.max(...boxes.map(bottom), ...points.map((point) => point.y)) + dy + MARGIN,
    nodes: mapValues(nodes, move),
    zones: mapValues(zones, move),
    edges: mapValues(edges, (line) => line.map(shift)),
  }
}

/**
 * The way a packet takes when it's stopped at a part rather than let in, as a
 * refusal or a step that is down stops it: it ends on the border it arrives
 * through, short of a node's centre. A way to a system already ends there.
 */
export function stoppedAt(spec: DiagramSpec, way: readonly Point[], to: string): readonly Point[] {
  return spec.nodes.includes(to) ? way.slice(0, -1) : way
}

/**
 * Where a packet runs between two stops: out of the centre of one, along the
 * line, into the centre of the next. A request ends at the border of the system
 * it asks, and the answer comes back the same way.
 */
export function ways(spec: DiagramSpec, drawn: Drawn): Record<string, Point[]> {
  return Object.fromEntries(
    spec.edges.flatMap((edge) => {
      const to = drawn.nodes[edge.to]
      const way = [centre(drawn.nodes[edge.from]!), ...drawn.edges[edgeKey(edge)]!, ...(to ? [centre(to)] : [])]
      return [
        [edgeKey(edge), way],
        [edgeKey({ from: edge.to, to: edge.from }), [...way].reverse()],
      ]
    }),
  )
}
