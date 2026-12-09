import { describe, expect, it } from 'vitest'
import { ART, GLASS, VESSELS, WIRE, toArt, wireSegments } from '../geometry'

const points = wireSegments().flatMap(([x1, y1, x2, y2]) => [
  [x1, y1],
  [x2, y2],
])

/** Wire points inside a vessel's mouth and below its rim. */
const inside = (index: number) => {
  const { x, height, radius } = VESSELS[index]!
  return points.filter(([px, py]) => Math.abs(px! - x) < radius && py! < height)
}

describe('the specimen', () => {
  it('is five vessels of five different heights, standing apart', () => {
    expect(VESSELS).toHaveLength(5)
    expect(new Set(VESSELS.map((vessel) => vessel.height)).size).toBe(5)
    VESSELS.slice(1).forEach((vessel, index) => {
      const before = VESSELS[index]!
      expect(vessel.x - vessel.radius).toBeGreaterThan(before.x + before.radius)
    })
  })

  it('has one wire that enters and leaves each of the first four, and leaves the last one empty', () => {
    VESSELS.slice(0, 4).forEach((_, index) => expect(inside(index).length).toBeGreaterThan(2))
    expect(inside(4)).toHaveLength(0)
    const last = points.slice(-1)[0]!
    expect(last[1]).toBeCloseTo(VESSELS[4]!.height, -1)
  })

  it('keeps the wire clear of the glass it passes through', () => {
    VESSELS.forEach(({ x, radius }, index) => {
      inside(index).forEach(([px, py]) => {
        expect(Math.abs(px! - x)).toBeLessThan(radius - GLASS.wall)
        expect(py).toBeGreaterThan(GLASS.base)
      })
    })
  })

  it('draws within its box, with room around it', () => {
    const corners = [
      ...VESSELS.flatMap(({ x, height, radius }) => [toArt(x - radius, height, radius), toArt(x + radius, 0, radius)]),
      ...points.map(([px, py]) => toArt(px!, py!)),
    ]
    corners.forEach(([ax, ay]) => {
      expect(ax).toBeGreaterThan(ART.width * 0.05)
      expect(ax).toBeLessThan(ART.width * 0.95)
      expect(ay).toBeGreaterThan(ART.height * 0.1)
      expect(ay).toBeLessThan(ART.height * 0.95)
    })
  })

  it('is one continuous wire', () => {
    WIRE.slice(1).forEach((curve, index) => expect(curve[0]).toEqual(WIRE[index]![3]))
    const segments = wireSegments()
    segments.slice(1).forEach(([x1, y1], index) => {
      const [, , x2, y2] = segments[index]!
      expect([x1, y1]).toEqual([x2, y2])
    })
  })
})
