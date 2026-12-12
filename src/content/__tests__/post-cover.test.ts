import { describe, expect, it } from 'vitest'
import { COVER_HEIGHT, COVER_WIDTH, coverLayout, coverSections, postCover } from '../post-cover'

const BODY = [
  '<p>One two three four five six seven eight nine ten.</p>',
  '<h2>First part</h2>',
  '<p>Alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi omicron pi rho sigma tau upsilon.</p>',
  '<h2>Second part</h2>',
  '<p>One two three four five.</p>',
  '<h3>A smaller one</h3>',
  '<p>Six seven eight nine ten.</p>',
  '<h3>Another</h3>',
  '<p>Eleven <em>twelve</em> thirteen&nbsp;fourteen fifteen.</p>',
].join('')

const widthOf = (band: { width: number }) => band.width

describe('coverSections', () => {
  it('makes one section per h2, with the text before the first heading as the first', () => {
    expect(coverSections(BODY)).toEqual([
      { heading: false, words: 10, breaks: [] },
      { heading: true, words: 20, breaks: [] },
      { heading: true, words: 15, breaks: [5, 10] },
    ])
  })

  it('counts words without the markup or the headings, and an entity as a space', () => {
    expect(coverSections('<h2>Ignored words here</h2><p>a <strong>b</strong>&nbsp;c</p>')).toEqual([
      { heading: true, words: 3, breaks: [] },
    ])
  })

  it('leaves out a stretch with no words', () => {
    expect(coverSections('<h2>Only a heading</h2><h2>Then text</h2><p>one two</p>')).toEqual([
      { heading: true, words: 2, breaks: [] },
    ])
    expect(coverSections('')).toEqual([])
  })

  it('reads headings with attributes and in capitals', () => {
    expect(coverSections('<p>a b</p><H2 id="x">T</H2><p>c</p>')).toHaveLength(2)
  })
})

describe('coverLayout', () => {
  const sections = coverSections(BODY)

  it('draws one band per section, the longest across the full width', () => {
    const { bands } = coverLayout(sections, 'baked-content')
    expect(bands).toHaveLength(3)
    const widths = bands.map(widthOf)
    const full = Math.max(...widths)
    expect(widths).toHaveLength(3)
    const [intro, first, second] = widths as [number, number, number]
    expect(first).toBeCloseTo(full, 0)
    expect(intro / full).toBeCloseTo(10 / 20, 1)
    expect(second / full).toBeCloseTo(15 / 20, 1)
  })

  it('starts every band at one edge and keeps its dashes inside it', () => {
    const { bands } = coverLayout(sections, 'baked-content')
    expect(new Set(bands.map((band) => band.x)).size).toBe(1)
    for (const band of bands) {
      expect(band.dashes[0]?.x).toBeCloseTo(band.x, 0)
      for (const dash of band.dashes) {
        expect(dash.x).toBeGreaterThanOrEqual(band.x - 0.05)
        expect(dash.x + dash.width).toBeLessThanOrEqual(band.x + band.width + 0.05)
      }
    }
  })

  it('keeps every mark inside the picture', () => {
    const { bands } = coverLayout(sections, 'baked-content')
    for (const band of bands) {
      for (const shape of [...band.dashes, ...band.marks]) {
        expect(shape.x).toBeGreaterThanOrEqual(0)
        expect(shape.x + shape.width).toBeLessThanOrEqual(COVER_WIDTH)
      }
      expect(band.y).toBeGreaterThanOrEqual(0)
      expect(band.y + band.height).toBeLessThanOrEqual(COVER_HEIGHT)
    }
  })

  it('marks each heading, and each h3 inside a band', () => {
    const { bands } = coverLayout(sections, 'baked-content')
    expect(bands.map((band) => band.marks.length)).toEqual([0, 1, 3])
  })

  it('lets the slug set the rhythm, and the body set the lengths', () => {
    const one = coverLayout(sections, 'baked-content')
    const other = coverLayout(sections, 'another-post')
    expect(one.bands.map((band) => band.dashes.map((dash) => dash.width))).not.toEqual(
      other.bands.map((band) => band.dashes.map((dash) => dash.width)),
    )
    expect(one.bands.map(widthOf)).toEqual(other.bands.map(widthOf))
  })
})

describe('postCover', () => {
  it('gives the same picture for the same post, every time', () => {
    expect(postCover({ bodyHtml: BODY, slug: 'baked-content' })).toBe(postCover({ bodyHtml: BODY, slug: 'baked-content' }))
  })

  it('is an SVG of the cover’s size', () => {
    const svg = postCover({ bodyHtml: BODY, slug: 'baked-content' })
    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true)
    expect(svg).toContain(`viewBox="0 0 ${COVER_WIDTH} ${COVER_HEIGHT}"`)
    expect(svg.endsWith('</svg>')).toBe(true)
  })

  it('holds no words from the post, only shapes', () => {
    const svg = postCover({ bodyHtml: '<h2>Secret <script>alert(1)</script></h2><p>words "here"</p>', slug: 'x' })
    expect(svg).not.toMatch(/Secret|script|words|here/)
  })

  it('paints in the published palette, and refuses anything that isn’t a colour', () => {
    const svg = postCover({ bodyHtml: BODY, slug: 'x', palette: { ink: '#fafafa', accent: '#b51a2b' } })
    expect(svg).toContain('#fafafa')
    expect(svg).toContain('#b51a2b')
    const odd = postCover({ bodyHtml: BODY, slug: 'x', palette: { ink: '"><script>', accent: 'red' } })
    expect(odd).not.toContain('script')
    expect(odd).toContain('#ffffff')
  })

  it('draws one short dash for a body with no words, never an empty box', () => {
    for (const bodyHtml of ['', '<figure><img src="/a.webp" alt=""></figure>', '<h2>Only a heading</h2>']) {
      const { bands } = coverLayout(coverSections(bodyHtml), 'x')
      expect(bands).toHaveLength(1)
      expect(bands[0]?.dashes).toHaveLength(1)
      expect(bands[0]?.marks).toEqual([])
      expect(postCover({ bodyHtml, slug: 'x' })).toContain('<rect')
    }
  })
})
