import { describe, expect, it } from 'vitest'
import { alongStrap, createLanyard, strapPath, type Lanyard } from '../lanyard'

const FRAME = 1 / 60
const play = (lanyard: Lanyard, seconds: number) => {
  for (let time = 0; time < seconds; time += FRAME) lanyard.step(FRAME)
}
const ringOf = (lanyard: Lanyard) => lanyard.strap[lanyard.strap.length - 1]!

describe('createLanyard', () => {
  it('hangs straight where it was drawn, and says it is at rest', () => {
    const lanyard = createLanyard(80)
    play(lanyard, 3)
    expect(lanyard.step(FRAME)).toBe(false)
    expect(ringOf(lanyard).x).toBeCloseTo(0, 5)
    expect(Math.abs(ringOf(lanyard).y)).toBeLessThan(0.1)
    expect(lanyard.lean).toBeCloseTo(0, 5)
  })

  it('swings when nudged, then comes back to rest', () => {
    const lanyard = createLanyard(80)
    lanyard.nudge(300)
    play(lanyard, 0.2)
    expect(Math.abs(lanyard.lean)).toBeGreaterThan(0.02)
    play(lanyard, 12)
    expect(lanyard.step(FRAME)).toBe(false)
    expect(Math.abs(ringOf(lanyard).x)).toBeLessThan(1)
  })

  it('keeps the spot that was taken under the pointer, however far it goes', () => {
    const lanyard = createLanyard(80)
    lanyard.grab({ x: 30, y: 40 })
    lanyard.drag({ x: -200, y: 160 })
    play(lanyard, 1)
    const ring = ringOf(lanyard)
    const x = ring.x + 30 * Math.cos(lanyard.lean) - 40 * Math.sin(lanyard.lean)
    const y = ring.y + 30 * Math.sin(lanyard.lean) + 40 * Math.cos(lanyard.lean)
    expect(x).toBeCloseTo(-200, -1)
    expect(y).toBeCloseTo(160, -1)
    lanyard.release()
    play(lanyard, 15)
    expect(Math.abs(ringOf(lanyard).x)).toBeLessThan(1)
    expect(Math.abs(ringOf(lanyard).y)).toBeLessThan(2)
  })

  it('stays finite when it is thrown about', () => {
    const lanyard = createLanyard(60)
    lanyard.grab({ x: 0, y: 0 })
    for (let index = 0; index < 60; index += 1) {
      lanyard.drag({ x: index % 2 ? 900 : -900, y: index % 3 ? 900 : -900 })
      lanyard.step(FRAME)
    }
    lanyard.release()
    play(lanyard, 20)
    expect(Number.isFinite(lanyard.lean + ringOf(lanyard).x)).toBe(true)
    expect(Math.abs(ringOf(lanyard).y)).toBeLessThan(2)
  })

  it('waits out a frame that takes no time', () => {
    const lanyard = createLanyard(80)
    lanyard.nudge(300)
    play(lanyard, 0.2)
    const lean = lanyard.lean
    expect(lanyard.step(0)).toBe(true)
    expect(lanyard.step(-0.001)).toBe(true)
    expect(lanyard.lean).toBe(lean)
    lanyard.step(FRAME)
    expect(Number.isFinite(lanyard.lean)).toBe(true)
  })

  it('turns to the back and round to the front again, at once where nothing may move', () => {
    const lanyard = createLanyard(80)
    lanyard.show('back')
    play(lanyard, 8)
    expect(lanyard.turn).toBeCloseTo(Math.PI, 1)
    lanyard.show('front')
    play(lanyard, 8)
    expect(lanyard.turn).toBeCloseTo(0, 1)
    lanyard.show('back', { still: true, direction: -1 })
    expect(lanyard.turn).toBe(-Math.PI)
  })
})

describe('strapPath and alongStrap', () => {
  const straight = [0, 1, 2, 3].map((index) => ({ x: 0, y: -30 + index * 10 }))

  it('draws from the top to the ring', () => {
    expect(strapPath(straight)).toMatch(/^M0\.00 -30\.00.*0\.00 0\.00$/)
  })

  it('finds a spot up the strap, and carries on past the top', () => {
    expect(alongStrap(straight, 15)).toEqual({ x: 0, y: -15, angle: 0 })
    expect(alongStrap(straight, 50).y).toBeCloseTo(-50)
  })
})
