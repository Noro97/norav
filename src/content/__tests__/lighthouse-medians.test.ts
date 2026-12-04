import { describe, expect, it } from 'vitest'
import { LIVE_LCP_LIMIT_MS, liveResults, median } from '../../../scripts/lighthouse-medians.mjs'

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
    const results = liveResults([
      report('https://norav.dev/', 900, 90),
      report('https://norav.dev/ru/', 980, 120),
      report('https://norav.dev/', 1100, 400),
      report('https://norav.dev/ru/', 990, 110),
      report('https://norav.dev/', 950, 100),
      report('https://norav.dev/ru/', 970, 130),
    ])
    expect(results).toEqual([
      { url: 'https://norav.dev/', runs: 3, lcp: 950, ttfb: 100, pass: true, problems: [] },
      { url: 'https://norav.dev/ru/', runs: 3, lcp: 980, ttfb: 120, pass: true, problems: [] },
    ])
  })

  it(`passes a median of ${LIVE_LCP_LIMIT_MS} ms and fails one a millisecond over`, () => {
    expect(liveResults([report('https://norav.dev/', 1000)])[0]).toMatchObject({ pass: true })
    expect(liveResults([report('https://norav.dev/', 1001)])[0]).toMatchObject({ pass: false })
  })

  it('fails a page with a run that broke, instead of taking the median of fewer runs', () => {
    const [result] = liveResults([
      report('https://norav.dev/', 900),
      report('https://norav.dev/', 920),
      report('https://norav.dev/', undefined, 100, { code: 'NO_FCP' }),
    ])
    expect(result).toMatchObject({ runs: 3, pass: false, problems: ['run 3: NO_FCP'] })
  })

  it('fails a page with a run that measured no LCP', () => {
    const [result] = liveResults([report('https://norav.dev/', 900), report('https://norav.dev/', undefined)])
    expect(result).toMatchObject({ pass: false, problems: ['run 2: no LCP'] })
  })
})
