import { describe, expect, it } from 'vitest'
import { last, layout, ways, ZONE_PAD } from '../kit/layout'
import type { Box, DiagramSpec, Point } from '../kit/types'
import { PUBLISH_PIPELINE } from '../publish-pipeline/spec'

const LAYOUTS = ['wide', 'narrow'] as const

const right = (box: Box) => box.x + box.width
const bottom = (box: Box) => box.y + box.height
const centre = (box: Box): Point => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 })

/** Whether a straight, axis-aligned segment runs through the inside of a box. */
function crosses(a: Point, b: Point, box: Box) {
  const [x1, x2] = [Math.min(a.x, b.x), Math.max(a.x, b.x)]
  const [y1, y2] = [Math.min(a.y, b.y), Math.max(a.y, b.y)]
  return x2 > box.x && x1 < right(box) && y2 > box.y && y1 < bottom(box)
}

const onBorder = (point: Point, box: Box) =>
  ((point.x === box.x || point.x === right(box)) && point.y >= box.y && point.y <= bottom(box)) ||
  ((point.y === box.y || point.y === bottom(box)) && point.x >= box.x && point.x <= right(box))

const SMALL: DiagramSpec = {
  id: 'small',
  nodes: ['a', 'b', 'c'],
  zones: [{ id: 'z', nodes: ['a', 'b'] }],
  edges: [
    { from: 'a', to: 'b' },
    { from: 'b', to: 'c' },
  ],
  layouts: {
    wide: { node: { width: 100, height: 40 }, gap: { x: 60, y: 20 }, place: { a: [0, 0], b: [0, 1], c: [1, 0] } },
    narrow: { node: { width: 100, height: 40 }, gap: { x: 0, y: 20 }, place: { a: [0, 0], b: [0, 1], c: [0, 3] } },
  },
  scenarios: [],
}

describe('the layout', () => {
  it('puts each node on its cell of the grid', () => {
    const { nodes } = layout(SMALL, 'narrow')
    expect(nodes.b!.x).toBe(nodes.a!.x)
    expect(nodes.b!.y).toBe(nodes.a!.y + 40 + 20)
    expect(nodes.c!.y).toBe(nodes.a!.y + 3 * (40 + 20))
    expect(nodes.a).toMatchObject({ width: 100, height: 40 })
  })

  it('draws a zone round its nodes, with room above them for its name', () => {
    const { nodes, zones } = layout(SMALL, 'narrow')
    expect(zones.z).toEqual({
      x: nodes.a!.x - ZONE_PAD.x,
      y: nodes.a!.y - ZONE_PAD.top,
      width: 100 + 2 * ZONE_PAD.x,
      height: bottom(nodes.b!) + ZONE_PAD.bottom - (nodes.a!.y - ZONE_PAD.top),
    })
  })

  it('joins a node to the one below it with one straight line between the sides that face', () => {
    const { nodes, edges } = layout(SMALL, 'narrow')
    expect(edges['a>b']).toEqual([
      { x: centre(nodes.a!).x, y: bottom(nodes.a!) },
      { x: centre(nodes.b!).x, y: nodes.b!.y },
    ])
  })

  it('turns through the gap between two columns to reach the next one', () => {
    const { nodes, edges } = layout(SMALL, 'wide')
    const line = edges['b>c']!
    expect(line[0]).toEqual({ x: right(nodes.b!), y: centre(nodes.b!).y })
    expect(last(line)).toEqual({ x: nodes.c!.x, y: centre(nodes.c!).y })
    const middle = (right(nodes.b!) + nodes.c!.x) / 2
    expect(line.slice(1, -1).every((point) => point.x === middle)).toBe(true)
  })

  it('sizes the drawing to hold every box and line, inside a margin', () => {
    for (const name of LAYOUTS) {
      const drawn = layout(PUBLISH_PIPELINE, name)
      const boxes = [...Object.values(drawn.nodes), ...Object.values(drawn.zones)]
      const points = Object.values(drawn.edges).flat()
      for (const box of boxes) {
        expect(box.x).toBeGreaterThan(0)
        expect(box.y).toBeGreaterThan(0)
        expect(right(box)).toBeLessThan(drawn.width)
        expect(bottom(box)).toBeLessThan(drawn.height)
      }
      for (const point of points) {
        expect(point.x).toBeGreaterThan(0)
        expect(point.y).toBeGreaterThan(0)
        expect(point.x).toBeLessThan(drawn.width)
        expect(point.y).toBeLessThan(drawn.height)
      }
    }
  })
})

describe('the publish pipeline, laid out', () => {
  for (const name of LAYOUTS) {
    it(`draws every line square, round every node it doesn't join (${name})`, () => {
      const drawn = layout(PUBLISH_PIPELINE, name)
      for (const edge of PUBLISH_PIPELINE.edges) {
        const line = drawn.edges[`${edge.from}>${edge.to}`]!
        expect(line.length).toBeGreaterThanOrEqual(2)
        line.slice(1).forEach((point, index) => {
          const previous = line[index]!
          expect(point.x === previous.x || point.y === previous.y).toBe(true)
          for (const [id, box] of Object.entries(drawn.nodes)) {
            if (id !== edge.from && id !== edge.to) expect(crosses(previous, point, box)).toBe(false)
          }
        })
      }
    })

    it(`ends each line on the border of what it points at (${name})`, () => {
      const drawn = layout(PUBLISH_PIPELINE, name)
      for (const edge of PUBLISH_PIPELINE.edges) {
        const line = drawn.edges[`${edge.from}>${edge.to}`]!
        expect(onBorder(line[0]!, drawn.nodes[edge.from]!)).toBe(true)
        expect(onBorder(last(line)!, drawn.nodes[edge.to] ?? drawn.zones[edge.to]!)).toBe(true)
      }
    })

    it(`keeps a request to a system outside every other system on its way (${name})`, () => {
      const drawn = layout(PUBLISH_PIPELINE, name)
      const line = drawn.edges['checksum>cms']!
      const others = Object.entries(drawn.zones).filter(([id]) => id !== 'cms')
      line.slice(2).forEach((point, index) => {
        for (const [, box] of others) expect(crosses(line[index + 1]!, point, box)).toBe(false)
      })
    })
  }

  it('fits the narrow drawing in the 272 px a 320 px screen leaves between its gutters', () => {
    expect(layout(PUBLISH_PIPELINE, 'narrow').width).toBeLessThanOrEqual(272)
  })

  it('fits the wide drawing in the 688 px a 768 px screen leaves between its gutters', () => {
    expect(layout(PUBLISH_PIPELINE, 'wide').width).toBeLessThanOrEqual(688)
  })
})

describe('the ways a packet takes', () => {
  it('runs from the centre of one step to the centre of the next, along the line between them', () => {
    const drawn = layout(PUBLISH_PIPELINE, 'narrow')
    const way = ways(PUBLISH_PIPELINE, drawn)['edit>validate']!
    expect(way[0]).toEqual(centre(drawn.nodes.edit!))
    expect(way.slice(1, -1)).toEqual(drawn.edges['edit>validate'])
    expect(last(way)).toEqual(centre(drawn.nodes.validate!))
  })

  it('stops a request at the border of the system it asks', () => {
    const drawn = layout(PUBLISH_PIPELINE, 'wide')
    const way = ways(PUBLISH_PIPELINE, drawn)['checksum>cms']!
    expect(last(way)).toEqual(last(drawn.edges['checksum>cms']!))
  })

  it('runs the answer back the way the request came', () => {
    const drawn = layout(PUBLISH_PIPELINE, 'wide')
    const all = ways(PUBLISH_PIPELINE, drawn)
    expect(all['cms>checksum']).toEqual([...all['checksum>cms']!].reverse())
  })

  it('has a way for every pair of stops in a row, in every scenario', () => {
    const all = ways(PUBLISH_PIPELINE, layout(PUBLISH_PIPELINE, 'wide'))
    for (const scenario of PUBLISH_PIPELINE.scenarios) {
      scenario.stops.slice(1).forEach((stop, index) => expect(all[`${scenario.stops[index]}>${stop}`]).toBeDefined())
    }
  })
})
