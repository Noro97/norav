import { describe, expect, it } from 'vitest'
import { figureSpans } from '../figureSpans'

const wide = { portrait: false }
const tall = { portrait: true }

describe('the columns a case study figure takes', () => {
  it('puts a desktop capture and the phone capture after it on one row', () => {
    expect(figureSpans([wide, tall, wide, tall])).toEqual(['pair-wide', 'pair-narrow', 'pair-wide', 'pair-narrow'])
  })

  it('gives a wide capture with no phone capture after it the whole row', () => {
    expect(figureSpans([wide, wide])).toEqual(['row', 'row'])
    expect(figureSpans([tall, wide])).toEqual(['third', 'row'])
  })

  it('sits phone captures three to a row when no desktop capture leads them', () => {
    expect(figureSpans([tall, tall, tall])).toEqual(['third', 'third', 'third'])
  })

  it('pairs only the first phone capture after a desktop one', () => {
    expect(figureSpans([wide, tall, tall])).toEqual(['pair-wide', 'pair-narrow', 'third'])
  })

  it('pairs a desktop capture with the phone after it wherever the pair falls', () => {
    expect(figureSpans([wide, wide, tall])).toEqual(['row', 'pair-wide', 'pair-narrow'])
    expect(figureSpans([wide, tall, wide])).toEqual(['pair-wide', 'pair-narrow', 'row'])
    expect(figureSpans([tall, wide, tall])).toEqual(['third', 'pair-wide', 'pair-narrow'])
  })

  it('has nothing to lay out for no figures', () => {
    expect(figureSpans([])).toEqual([])
  })
})
