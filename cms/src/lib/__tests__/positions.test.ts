import { describe, expect, it } from 'vitest'
import { placeAmong } from '../positions'

const bounds = (first: number | null, last: number | null, anchor: number | null = null, next: number | null = null) => ({
  first: first === null ? null : String(first),
  last: last === null ? null : String(last),
  anchor: anchor === null ? null : String(anchor),
  next: next === null ? null : String(next),
})

describe('placeAmong', () => {
  it('puts the first of anything at 1000, wherever it was asked for', () => {
    expect(placeAmong(bounds(null, null), 'start')).toBe(1000)
    expect(placeAmong(bounds(null, null), 'end')).toBe(1000)
    expect(placeAmong(undefined, 'end')).toBe(1000)
  })

  it('goes before the first, after the last, or halfway to the next', () => {
    expect(placeAmong(bounds(1000, 3000), 'start')).toBe(0)
    expect(placeAmong(bounds(0, 3000), 'start')).toBe(-1000)
    expect(placeAmong(bounds(1000, 3000), 'end')).toBe(4000)
    expect(placeAmong(bounds(1000, 3000, 1000, 2000), 'after')).toBe(1500)
    expect(placeAmong(bounds(1000, 3000, 3000), 'after')).toBe(4000)
  })

  it('appends when the row to follow is not there', () => {
    expect(placeAmong(bounds(1000, 3000), 'after')).toBe(4000)
  })

  it('reads the decimal and negative positions the database hands back as text', () => {
    const fromDatabase = { first: '-1000', last: '2500.5', anchor: '-500', next: '0.25' }
    expect(placeAmong(fromDatabase, 'start')).toBe(-2000)
    expect(placeAmong(fromDatabase, 'end')).toBe(3500.5)
    expect(placeAmong(fromDatabase, 'after')).toBe(-249.875)
  })
})
