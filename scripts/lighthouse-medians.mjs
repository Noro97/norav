// =============================================================================
// Medians of Lighthouse runs, per page, and the line live LCP has to stay under.
// scripts/measure-live.mjs runs Lighthouse against production and prints these.
// =============================================================================

/** D11's target for the first paint that matters, on production, in milliseconds. */
export const LIVE_LCP_LIMIT_MS = 1000

/** The middle value, or the mean of the middle two. */
export function median(values) {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = sorted.length >> 1
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

/** The median of the values a run measured, or null when none did. */
function measuredMedian(values) {
  const measured = values.filter((value) => value !== undefined)
  return measured.length === 0 ? null : median(measured)
}

/**
 * One line per page asked for, in that order: how many runs it had, the median LCP and
 * server response time, and whether it passed. A page with fewer runs than asked for, or
 * with a run that broke or measured no LCP, fails, rather than passing on a median of
 * fewer runs, or on none.
 */
export function liveResults(reports, { pages, runs: expected, limit = LIVE_LCP_LIMIT_MS }) {
  return pages.map((url) => {
    const runs = reports.filter((report) => report.requestedUrl === url)
    const lcps = runs.map((run) => run.audits['largest-contentful-paint']?.numericValue)
    const problems = [
      ...(runs.length < expected ? [`${runs.length} of ${expected} runs`] : []),
      ...runs.flatMap((run, index) => {
        if (run.runtimeError) return [`run ${index + 1}: ${run.runtimeError.code}`]
        if (lcps[index] === undefined) return [`run ${index + 1}: no LCP`]
        return []
      }),
    ]
    const lcp = measuredMedian(lcps)
    const ttfb = measuredMedian(runs.map((run) => run.audits['server-response-time']?.numericValue))
    return { url, runs: runs.length, lcp, ttfb, pass: problems.length === 0 && lcp <= limit, problems }
  })
}
