import { describe, expect, it } from 'vitest'
import { withFigureSizes } from '../figure-sizes'

const ID = '0f8fad5b-d9cb-469f-a165-70867728950e'
const OTHER = '7c9e6679-7425-40de-944b-e07fc1f90ae7'
const sizes = new Map([[ID, { width: 1600, height: 1000 }]])

const figure = (image: string, extra: Record<string, unknown> = {}) => ({
  image,
  video: '',
  alt: 'What it shows',
  caption: '',
  portrait: false,
  autoplay: false,
  ...extra,
})

const study = (...figures: Record<string, unknown>[]) => ({ title: 'A study', figures })

describe('figure sizes at publish', () => {
  it('gives a library still the size the library measured, so the site can hold its frame', () => {
    const content = withFigureSizes('case_study', study(figure(`media:${ID}`)), sizes)
    expect(content.figures).toEqual([figure(`media:${ID}`, { width: 1600, height: 1000 })])
  })

  it('matches the reference however its letters are cased, as publish resolves it', () => {
    const content = withFigureSizes('case_study', study(figure(`media:${ID.toUpperCase()}`)), sizes)
    expect(content.figures).toEqual([expect.objectContaining({ width: 1600, height: 1000 })])
  })

  it('leaves a file in the site\'s own folder as it is: the library knows nothing of it', () => {
    const path = figure('/assets/case-studies/norav/validation-v1.webp')
    expect(withFigureSizes('case_study', study(path), sizes).figures).toEqual([path])
  })

  it('replaces a size stored with the figure, because the file can be replaced after it was written', () => {
    const stale = figure(`media:${ID}`, { width: 1920, height: 1080 })
    expect(withFigureSizes('case_study', study(stale), sizes).figures).toEqual([
      figure(`media:${ID}`, { width: 1600, height: 1000 }),
    ])
  })

  it('drops a stored size when the library measured none, so the site falls back rather than guess', () => {
    const unmeasured = figure(`media:${OTHER}`, { width: 1920, height: 1080 })
    expect(withFigureSizes('case_study', study(unmeasured), sizes).figures).toEqual([figure(`media:${OTHER}`)])
  })

  it('drops a size stored with a file the library doesn\'t hold, since the site measures its own files', () => {
    const switched = figure('/assets/case-studies/norav/validation-v1.webp', { width: 1920, height: 1080 })
    expect(withFigureSizes('case_study', study(switched), sizes).figures).toEqual([
      figure('/assets/case-studies/norav/validation-v1.webp'),
    ])
  })

  it('changes nothing for a study whose figures the library can\'t size, so today\'s publish is the same', () => {
    const content = study(figure('/assets/a.webp'), figure(`media:${OTHER}`))
    expect(withFigureSizes('case_study', content, sizes)).toEqual(content)
  })

  it('leaves every other block type alone', () => {
    const content = { figures: [figure(`media:${ID}`)] }
    expect(withFigureSizes('lab_teaser', content, sizes)).toBe(content)
  })

  it('returns a copy and leaves what it was given as it was', () => {
    const content = study(figure(`media:${ID}`))
    const before = structuredClone(content)
    withFigureSizes('case_study', content, sizes)
    expect(content).toEqual(before)
  })
})

describe('a work list card\'s picture at publish (S28)', () => {
  const list = (...items: Record<string, unknown>[]) => ({ title: 'Products I built', items })

  it('gives a library image the size the library measured, beside its page', () => {
    const content = withFigureSizes('work_index', list({ page: 'work/norav', image: `media:${ID}` }), sizes)
    expect(content.items).toEqual([{ page: 'work/norav', image: `media:${ID}`, width: 1600, height: 1000 }])
  })

  it('leaves an item with no picture, or a file in the site\'s own folder, with no size', () => {
    const content = list({ page: 'work/proof' }, { page: 'work/norav', image: '/assets/case-studies/norav/validation-v1.webp' })
    expect(withFigureSizes('work_index', content, sizes)).toEqual(content)
  })

  it('drops a stored size the library no longer backs', () => {
    const stale = { page: 'work/norav', image: `media:${OTHER}`, width: 1920, height: 1080 }
    expect(withFigureSizes('work_index', list(stale), sizes).items).toEqual([{ page: 'work/norav', image: `media:${OTHER}` }])
  })

  it('returns a copy and leaves what it was given as it was', () => {
    const content = list({ page: 'work/norav', image: `media:${ID}` })
    const before = structuredClone(content)
    withFigureSizes('work_index', content, sizes)
    expect(content).toEqual(before)
  })
})
