import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { layout } from '../kit/layout'
import { glowFrames, schedule } from '../kit/schedule'
import { mainRun, schematicPace } from '../schematic/run'
import { Schematic } from '../schematic/Schematic'
import { SPECS } from '../specs'

const drawn = (id: string) => render(<Schematic id={id} />).container.querySelector('svg')

describe.each(Object.entries(SPECS))('the %s schematic', (id, spec) => {
  it('draws every part of the diagram from its wide layout, and no words', () => {
    const svg = drawn(id)!
    const wide = layout(spec, 'wide')
    expect(svg.dataset.schematic).toBe(id)
    expect(svg.getAttribute('viewBox')).toBe(`0 0 ${wide.width} ${wide.height}`)
    expect(svg.querySelectorAll('[data-zone]')).toHaveLength(spec.zones.length)
    expect(svg.querySelectorAll('[data-edge]')).toHaveLength(spec.edges.length)
    expect([...svg.querySelectorAll<SVGElement>('[data-part]')].map((part) => part.dataset.part)).toEqual(spec.nodes)
    expect(svg.querySelector('text')).toBeNull()
    expect(svg.textContent).toBe('')
  })

  it('is hidden from a screen reader and the keyboard, since the row names the link', () => {
    const svg = drawn(id)!
    expect(svg).toHaveAttribute('aria-hidden', 'true')
    expect(svg).toHaveAttribute('focusable', 'false')
  })

  it('is complete without its motion: the packet and the lit outlines start hidden', () => {
    const svg = drawn(id)!
    expect(svg.querySelectorAll('[data-packet]')).toHaveLength(1)
    expect(svg.querySelector('[data-packet]')).toHaveAttribute('opacity', '0')
    for (const glow of svg.querySelectorAll('[data-glow]')) expect(glow).toHaveAttribute('opacity', '0')
  })

  it('runs a run that ends well, the longest it has, in about two seconds', () => {
    const run = mainRun(spec)!
    expect(run.refused || run.down).toBeFalsy()
    const others = spec.scenarios.filter((scenario) => !scenario.refused && !scenario.down)
    expect(Math.max(...others.map((scenario) => scenario.stops.length))).toBe(run.stops.length)
    const { total } = schedule(spec, 'wide', run, schematicPace(run))
    expect(total).toBeGreaterThanOrEqual(1500)
    expect(total).toBeLessThanOrEqual(2500)
  })

  it('lights each part in keyframes the browser accepts, however close its visits come', () => {
    const run = mainRun(spec)!
    const { visits, total } = schedule(spec, 'wide', run, schematicPace(run))
    for (const part of new Set(visits.map((visit) => visit.part))) {
      const times = visits.filter((visit) => visit.part === part).map((visit) => visit.at)
      expect(ascending(glowFrames(times, total, false)), part).toBe(true)
    }
  })
})

/** Web Animations throws on keyframes whose offsets go back, which would leave a row that never runs again. */
const ascending = (frames: Keyframe[]) =>
  frames.every((frame, index) => index === 0 || (frame.offset ?? 0) >= (frames[index - 1]!.offset ?? 0))

describe('glowFrames', () => {
  it('keeps a part lit from one visit to the next when the second comes before the first has faded', () => {
    const frames = glowFrames([500, 700], 2000, false)
    expect(ascending(frames)).toBe(true)
    const between = frames.filter((frame) => (frame.offset ?? 0) > 0.25 && (frame.offset ?? 0) < 0.35)
    expect(between.every((frame) => frame.opacity === 1)).toBe(true)
  })
})

describe('Schematic', () => {
  it('draws nothing for a diagram the kit does not know: content can be newer than the code', () => {
    expect(drawn('nothing-drawn')).toBeNull()
  })

  it('takes the run each case study shows first', () => {
    expect(mainRun(SPECS['publish-pipeline'])?.id).toBe('publish')
    expect(mainRun(SPECS['judging-queue'])?.id).toBe('after')
    expect(mainRun(SPECS['api-contract'])?.id).toBe('test')
  })
})
