import { describe, expect, it } from 'vitest'
import { displayUrl, estimateWidth, fitToWidth, measureFor, shownText } from '../serp'

/** Every character 10 px wide: easy sums. */
const tenEach = (text: string) => text.length * 10

describe('fitting a listing to a search result', () => {
  it('leaves text that fits alone', () => {
    expect(fitToWidth('Work — Norayr', 600, tenEach)).toEqual({ text: 'Work — Norayr', cut: false })
  })

  it('cuts by width, at a word near the end, with " ..." after', () => {
    const fitted = fitToWidth('Case studies of products I built end to end', 200, tenEach)
    expect(fitted.cut).toBe(true)
    expect(fitted.text.endsWith(' ...')).toBe(true)
    expect(tenEach(fitted.text)).toBeLessThanOrEqual(200)
    expect(fitted.text).toBe('Case studies of ...')
  })

  it('cuts mid-word when no word ends near the limit', () => {
    const fitted = fitToWidth('Supercalifragilisticexpialidocious', 100, tenEach)
    expect(fitted).toEqual({ text: 'Superc ...', cut: true })
  })

  it('cuts a title of wide letters sooner than one of narrow letters', () => {
    const measure = measureFor('20px Arial')
    const wide = fitToWidth('W'.repeat(60), 600, measure)
    const narrow = fitToWidth('i'.repeat(60), 600, measure)
    expect(wide.cut).toBe(true)
    expect(narrow.cut).toBe(false)
  })
})

describe('measuring without a canvas', () => {
  it('scales with the font size', () => {
    expect(estimateWidth('Norayr', 20)).toBeCloseTo(estimateWidth('Norayr', 10) * 2)
  })

  it('uses the canvas when there is one, in its own font even when another measure shares the canvas', () => {
    const context = {
      font: '',
      measureText(this: { font: string }, text: string) {
        return { width: text.length * (this.font.startsWith('20px') ? 10 : 7) }
      },
    } as unknown as CanvasRenderingContext2D
    const title = measureFor('20px Arial', () => context)
    const description = measureFor('14px Arial', () => context)
    expect(description('abc')).toBe(21)
    expect(title('abc')).toBe(30)
    expect(description('abc')).toBe(21)
  })
})

describe('what a field shows', () => {
  it('prefers its own words, then the first section’s, then the site’s', () => {
    expect(shownText('Own', { section: 'Section', site: 'Site' })).toEqual({ text: 'Own', from: 'own' })
    expect(shownText('  ', { section: 'Section', site: 'Site' })).toEqual({ text: 'Section', from: 'section' })
    expect(shownText(undefined, { site: 'Site' })).toEqual({ text: 'Site', from: 'site' })
    expect(shownText(undefined, {})).toEqual({ text: '', from: 'site' })
  })

  it('shows the address as a search result does', () => {
    expect(displayUrl('/')).toBe('https://norav.dev')
    expect(displayUrl('/ru/work/yerkir')).toBe('https://norav.dev › ru › work › yerkir')
  })
})
