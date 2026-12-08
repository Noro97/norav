import { DIAGRAM_IDS, LOCALES } from '@norav/content-schema'
import { describe, expect, it } from 'vitest'
import { edgeKey } from '../kit/layout'
import { DIAGRAMS, diagramFor } from '../registry'

const sorted = (values: Iterable<string>) => [...values].sort()

describe('the diagrams the kit draws', () => {
  it('are the ones a block can name', () => {
    expect(sorted(Object.keys(DIAGRAMS))).toEqual(sorted(DIAGRAM_IDS))
  })

  it('give nothing for an id they do not know', () => {
    expect(diagramFor('nothing-drawn')).toBeUndefined()
    expect(diagramFor(undefined)).toBeUndefined()
  })
})

describe.each(Object.entries(DIAGRAMS))('the %s diagram', (id, { spec, labels }) => {
  const parts = new Set([...spec.nodes, ...spec.zones.map((zone) => zone.id)])
  const joined = new Set(spec.edges.flatMap((edge) => [edgeKey(edge), edgeKey({ from: edge.to, to: edge.from })]))

  it('carries its own id', () => {
    expect(spec.id).toBe(id)
  })

  it('names each node once', () => {
    expect(new Set(spec.nodes).size).toBe(spec.nodes.length)
  })

  it('has no empty zone, and every node a zone holds is a node of the diagram', () => {
    for (const zone of spec.zones) {
      expect(zone.nodes.length).toBeGreaterThan(0)
      for (const node of zone.nodes) expect(spec.nodes).toContain(node)
    }
  })

  it('places every node in each layout, and nothing else', () => {
    for (const layout of Object.values(spec.layouts)) expect(sorted(Object.keys(layout.place))).toEqual(sorted(spec.nodes))
  })

  it('draws every arrow between parts it has', () => {
    for (const edge of spec.edges) {
      expect(spec.nodes).toContain(edge.from)
      expect(parts).toContain(edge.to)
    }
  })

  it('runs every scenario along its arrows, and ends each the way it says', () => {
    for (const scenario of spec.scenarios) {
      expect(scenario.stops.length).toBeGreaterThan(1)
      for (const stops of [scenario.stops, scenario.resume ?? []]) {
        stops.slice(1).forEach((stop, index) => expect(joined).toContain(`${stops[index]}>${stop}`))
      }
      for (const kept of scenario.keep) expect(parts).toContain(kept)
      const end = scenario.stops[scenario.stops.length - 1]!
      if (scenario.refused) expect(spec.nodes).toContain(end)
      if (scenario.down) {
        expect(parts).toContain(scenario.down)
        expect(end).toBe(scenario.down)
      }
      expect(Boolean(scenario.refused && scenario.down), `${scenario.id} is refused or lost, not both`).toBe(false)
    }
  })

  it('carries a run on only after a loss, and never back through what was lost', () => {
    for (const scenario of spec.scenarios.filter((each) => each.resume)) {
      expect(scenario.down).toBeDefined()
      expect(scenario.resume!.length).toBeGreaterThan(1)
      expect(scenario.resume).not.toContain(scenario.down)
      expect(scenario.keep).not.toContain(scenario.down)
    }
  })

  it('runs a line through the lane only between two nodes', () => {
    for (const edge of spec.edges.filter((each) => each.around)) expect(spec.nodes).toContain(edge.to)
  })

  it.each(LOCALES)('has every word it draws in %s, and no other', (locale) => {
    const words = labels[locale]
    const filled = (record: Readonly<Record<string, string>>) => Object.values(record).every((word) => word.trim().length > 0)
    expect(sorted(Object.keys(words.nodes))).toEqual(sorted(spec.nodes))
    expect(sorted(Object.keys(words.zones))).toEqual(sorted(spec.zones.map((zone) => zone.id)))
    expect(sorted(Object.keys(words.scenarios))).toEqual(sorted(spec.scenarios.map((scenario) => scenario.id)))
    expect(sorted(Object.keys(words.outcomes))).toEqual(sorted(spec.scenarios.map((scenario) => scenario.id)))
    for (const record of [words.nodes, words.zones, words.scenarios, words.outcomes]) expect(filled(record)).toBe(true)
  })
})
