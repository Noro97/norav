import { describe, expect, it } from 'vitest'
import { LIVE_LCP_LIMIT_MS, liveResults, median } from '../../../scripts/lighthouse-medians.mjs'

const EN = 'https://norav.dev/'
const RU = 'https://norav.dev/ru/'

const report = (url: string, lcp: number | undefined, ttfb = 100, runtimeError?: { code: string }) => ({
  requestedUrl: url,
  runtimeError,
  audits: {
    'largest-contentful-paint': lcp === undefined ? {} : { numericValue: lcp },
    'server-response-time': { numericValue: ttfb },
  },
})

describe('median', () => {
  it('takes the middle run of an odd number', () => {
    expect(median([1200, 900, 950])).toBe(950)
  })

  it('takes the mean of the middle two of an even number', () => {
    expect(median([900, 1000, 940, 980])).toBe(960)
  })
})

describe('liveResults', () => {
  it('groups the runs by the address Lighthouse was asked for', () => {
    const results = liveResults(
      [
        report(EN, 900, 90),
        report(RU, 980, 120),
        report(EN, 1100, 400),
        report(RU, 990, 110),
        report(EN, 950, 100),
        report(RU, 970, 130),
      ],
      { pages: [EN, RU], runs: 3 },
    )
    expect(results).toEqual([
      { url: EN, runs: 3, lcp: 950, ttfb: 100, pass: true, problems: [] },
      { url: RU, runs: 3, lcp: 980, ttfb: 120, pass: true, problems: [] },
    ])
  })

  it(`passes a median of ${LIVE_LCP_LIMIT_MS} ms and fails one a millisecond over`, () => {
    expect(liveResults([report(EN, 1000)], { pages: [EN], runs: 1 })[0]).toMatchObject({ pass: true })
    expect(liveResults([report(EN, 1001)], { pages: [EN], runs: 1 })[0]).toMatchObject({ pass: false })
  })

  it('fails a page with a run that broke, instead of taking the median of fewer runs', () => {
    const [result] = liveResults([report(EN, 900), report(EN, 920), report(EN, undefined, 100, { code: 'NO_FCP' })], {
      pages: [EN],
      runs: 3,
    })
    expect(result).toMatchObject({ runs: 3, pass: false, problems: ['run 3: NO_FCP'] })
  })

  it('fails a page with a run that measured no LCP', () => {
    const [result] = liveResults([report(EN, 900), report(EN, undefined)], { pages: [EN], runs: 2 })
    expect(result).toMatchObject({ pass: false, problems: ['run 2: no LCP'] })
  })

  it('gives no median when no run measured an LCP', () => {
    const [result] = liveResults([report(EN, undefined)], { pages: [EN], runs: 1 })
    expect(result).toMatchObject({ lcp: null, pass: false })
  })

  it('fails every page when Lighthouse wrote no reports, rather than passing on nothing', () => {
    expect(liveResults([], { pages: [EN, RU], runs: 5 })).toEqual([
      { url: EN, runs: 0, lcp: null, ttfb: null, pass: false, problems: ['0 of 5 runs'] },
      { url: RU, runs: 0, lcp: null, ttfb: null, pass: false, problems: ['0 of 5 runs'] },
    ])
  })

  it('fails a page with fewer runs than were asked for', () => {
    const [result] = liveResults([report(EN, 900), report(EN, 920)], { pages: [EN], runs: 5 })
    expect(result).toMatchObject({ runs: 2, lcp: 910, pass: false, problems: ['2 of 5 runs'] })
  })
})
